using AutoGrader.Application.Interfaces;
using AutoGrader.Domain.Constants;
using AutoGrader.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;

namespace AutoGrader.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class SubmissionSessionsController : ControllerBase
    {
        private readonly IRepository<SubmissionSession> _sessionRepo;
        private readonly IRepository<Student> _studentRepo;
        private readonly IRepository<User> _userRepo;

        public SubmissionSessionsController(
            IRepository<SubmissionSession> sessionRepo,
            IRepository<Student> studentRepo,
            IRepository<User> userRepo)
        {
            _sessionRepo = sessionRepo;
            _studentRepo = studentRepo;
            _userRepo = userRepo;
        }

        private async Task<List<string>> GetManagedClassesAsync()
        {
            var role = User.FindFirst(ClaimTypes.Role)?.Value;
            if (role == AppRoles.Admin)
            {
                var allStudents = await _studentRepo.GetAllAsync();
                return allStudents
                    .Select(s => s.ClassName?.Trim())
                    .Where(c => !string.IsNullOrWhiteSpace(c))
                    .Select(c => c!)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .OrderBy(c => c)
                    .ToList();
            }

            var userId = User.FindFirst("UserId")?.Value;
            User? teacher = null;
            if (!string.IsNullOrEmpty(userId))
            {
                try { teacher = await _userRepo.GetByIdAsync(userId); } catch { /* fallback */ }
            }
            if (teacher == null)
            {
                var username = User.Identity?.Name;
                if (!string.IsNullOrEmpty(username))
                {
                    var users = await _userRepo.GetAllAsync();
                    teacher = users.FirstOrDefault(u => !string.IsNullOrEmpty(u.Username) && u.Username.Equals(username, StringComparison.OrdinalIgnoreCase));
                }
            }

            return (teacher?.AllowedClasses ?? new List<string>())
                .Where(c => !string.IsNullOrWhiteSpace(c))
                .Select(c => c.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(c => c)
                .ToList();
        }

        [HttpGet("my-classes")]
        [Authorize(Roles = "Admin,Teacher")]
        public async Task<IActionResult> GetManagedClassSessions()
        {
            var classes = await GetManagedClassesAsync();
            var sessions = (await _sessionRepo.GetAllAsync()).ToList();
            var now = DateTime.UtcNow;

            var result = classes.Select(cls =>
            {
                var session = sessions.FirstOrDefault(s =>
                    !string.IsNullOrWhiteSpace(s.ClassName) &&
                    s.ClassName.Trim().Equals(cls, StringComparison.OrdinalIgnoreCase));

                bool active = session != null && session.IsOpen && (!session.ExpiresAt.HasValue || session.ExpiresAt.Value > now);

                return new
                {
                    className = cls,
                    isOpen = active,
                    title = session?.Title ?? $"Nộp bài lớp {cls}",
                    allowedRubricId = session?.AllowedRubricId ?? "",
                    gradingMode = session?.GradingMode ?? "ai",
                    openedBy = session?.OpenedBy ?? "",
                    openedAt = session?.OpenedAt,
                    expiresAt = session?.ExpiresAt
                };
            });

            return Ok(result);
        }

        public class ToggleSessionRequest
        {
            public string ClassName { get; set; } = string.Empty;
            public bool IsOpen { get; set; }
            public string? Title { get; set; }
            public string? AllowedRubricId { get; set; }
            public string? GradingMode { get; set; }
            public int? DurationMinutes { get; set; }
        }

        [HttpPost("toggle")]
        [Authorize(Roles = "Admin,Teacher")]
        public async Task<IActionResult> ToggleClassSession([FromBody] ToggleSessionRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.ClassName))
                return BadRequest(new { message = "Vui lòng chọn lớp học." });

            var targetClass = request.ClassName.Trim();
            var role = User.FindFirst(ClaimTypes.Role)?.Value;
            if (role == AppRoles.Teacher)
            {
                var managed = await GetManagedClassesAsync();
                if (!managed.Any(c => c.Equals(targetClass, StringComparison.OrdinalIgnoreCase)))
                {
                    return StatusCode(403, new { message = $"Bạn không được phân công quản lý lớp '{targetClass}'." });
                }
            }

            var sessions = await _sessionRepo.GetAllAsync();
            var existing = sessions.FirstOrDefault(s =>
                !string.IsNullOrWhiteSpace(s.ClassName) &&
                s.ClassName.Trim().Equals(targetClass, StringComparison.OrdinalIgnoreCase));

            var username = User.Identity?.Name ?? "teacher";
            var now = DateTime.UtcNow;
            DateTime? expiresAt = request.IsOpen && request.DurationMinutes.HasValue && request.DurationMinutes.Value > 0
                ? now.AddMinutes(request.DurationMinutes.Value)
                : null;

            if (existing == null)
            {
                existing = new SubmissionSession
                {
                    ClassName = targetClass,
                    IsOpen = request.IsOpen,
                    Title = string.IsNullOrWhiteSpace(request.Title) ? $"Nộp bài lớp {targetClass}" : request.Title.Trim(),
                    AllowedRubricId = string.IsNullOrWhiteSpace(request.AllowedRubricId) ? null : request.AllowedRubricId.Trim(),
                    GradingMode = string.IsNullOrWhiteSpace(request.GradingMode) ? "ai" : request.GradingMode.Trim().ToLower(),
                    OpenedBy = username,
                    OpenedAt = now,
                    ExpiresAt = expiresAt
                };
                await _sessionRepo.CreateAsync(existing);
            }
            else
            {
                existing.IsOpen = request.IsOpen;
                if (!string.IsNullOrWhiteSpace(request.Title)) existing.Title = request.Title.Trim();
                existing.AllowedRubricId = string.IsNullOrWhiteSpace(request.AllowedRubricId) ? null : request.AllowedRubricId.Trim();
                if (!string.IsNullOrWhiteSpace(request.GradingMode)) existing.GradingMode = request.GradingMode.Trim().ToLower();
                existing.OpenedBy = username;
                existing.OpenedAt = now;
                existing.ExpiresAt = expiresAt;
                await _sessionRepo.UpdateAsync(existing.Id, existing);
            }

            return Ok(new
            {
                message = request.IsOpen
                    ? $"Đã mở Trạm Nộp Bài cho lớp {targetClass}!"
                    : $"Đã đóng Trạm Nộp Bài cho lớp {targetClass}!",
                session = existing
            });
        }

        [HttpGet("status")]
        [Authorize(Roles = "Admin,Teacher,Student")]
        public async Task<IActionResult> GetMySubmissionStatus()
        {
            var role = User.FindFirst(ClaimTypes.Role)?.Value;
            if (role != AppRoles.Student)
            {
                return Ok(new { canSubmit = true, isStaff = true });
            }

            var studentCode = User.FindFirst("ReferenceId")?.Value;
            if (string.IsNullOrWhiteSpace(studentCode))
            {
                return Ok(new { canSubmit = false, message = "Tài khoản chưa liên kết mã học sinh." });
            }

            var students = await _studentRepo.GetAllAsync();
            var student = students.FirstOrDefault(s =>
                !string.IsNullOrWhiteSpace(s.StudentCode) &&
                s.StudentCode.Trim().Equals(studentCode.Trim(), StringComparison.OrdinalIgnoreCase));

            if (student == null || string.IsNullOrWhiteSpace(student.ClassName))
            {
                return Ok(new { canSubmit = false, message = "Chưa xác định được lớp học của bạn." });
            }

            var sessions = await _sessionRepo.GetAllAsync();
            var now = DateTime.UtcNow;
            var activeSession = sessions.FirstOrDefault(s =>
                s.IsOpen &&
                !string.IsNullOrWhiteSpace(s.ClassName) &&
                s.ClassName.Trim().Equals(student.ClassName.Trim(), StringComparison.OrdinalIgnoreCase) &&
                (!s.ExpiresAt.HasValue || s.ExpiresAt.Value > now));

            if (activeSession == null)
            {
                return Ok(new
                {
                    canSubmit = false,
                    className = student.ClassName,
                    message = $"Giáo viên hiện chưa mở Trạm Nộp Bài cho lớp {student.ClassName}."
                });
            }

            return Ok(new
            {
                canSubmit = true,
                className = student.ClassName,
                title = activeSession.Title,
                allowedRubricId = activeSession.AllowedRubricId ?? "",
                gradingMode = activeSession.GradingMode,
                openedBy = activeSession.OpenedBy,
                expiresAt = activeSession.ExpiresAt
            });
        }
    }
}
