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
    public class StudentsController : ControllerBase
    {
        private readonly IRepository<Student> _studentRepository;
        private readonly IRepository<StudentResult> _resultRepository;
        private readonly IRepository<Rubric> _rubricRepository;
        private readonly IRepository<User> _userRepository;

        public StudentsController(
            IRepository<Student> studentRepository,
            IRepository<StudentResult> resultRepository,
            IRepository<Rubric> rubricRepository,
            IRepository<User> userRepository)
        {
            _studentRepository = studentRepository;
            _resultRepository = resultRepository;
            _rubricRepository = rubricRepository;
            _userRepository = userRepository;
        }

        private async Task<User?> GetCurrentTeacherAsync()
        {
            var userId = User.FindFirst("UserId")?.Value;
            if (!string.IsNullOrEmpty(userId))
            {
                try
                {
                    var byId = await _userRepository.GetByIdAsync(userId);
                    if (byId != null) return byId;
                }
                catch
                {
                    // Fallback to username lookup if UserId claim is not an ObjectId
                }
            }

            var username = User.Identity?.Name ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(username)) return null;

            var users = await _userRepository.GetAllAsync();
            return users.FirstOrDefault(u => !string.IsNullOrEmpty(u.Username) &&
                                             u.Username.Equals(username, StringComparison.OrdinalIgnoreCase));
        }

        [HttpGet]
        [Authorize(Roles = "Admin,Teacher,Student")]
        public async Task<ActionResult<IEnumerable<Student>>> GetAll()
        {
            var students = await _studentRepository.GetAllAsync();
            var role = User.FindFirst(ClaimTypes.Role)?.Value;

            if (role == AppRoles.Teacher)
            {
                var teacher = await GetCurrentTeacherAsync();
                if (teacher == null) return Unauthorized();

                var username = User.Identity?.Name ?? string.Empty;
                var allowedClasses = (teacher.AllowedClasses ?? new List<string>())
                    .Select(c => c.ToLower().Trim())
                    .ToList();

                students = students.Where(s =>
                    (!string.IsNullOrWhiteSpace(s.CreatedBy) && s.CreatedBy.Equals(username, StringComparison.OrdinalIgnoreCase)) ||
                    (!string.IsNullOrWhiteSpace(s.ClassName) && allowedClasses.Contains(s.ClassName.ToLower().Trim()))
                );
            }
            else if (role == AppRoles.Student)
            {
                var studentCode = User.FindFirst("ReferenceId")?.Value;
                students = students.Where(s =>
                    !string.IsNullOrWhiteSpace(s.StudentCode) &&
                    !string.IsNullOrWhiteSpace(studentCode) &&
                    s.StudentCode.Equals(studentCode.Trim(), StringComparison.OrdinalIgnoreCase));
            }

            return Ok(students.OrderBy(s => s.ClassName).ThenBy(s => s.StudentCode).ToList());
        }

        [HttpGet("leaderboard")]
        [Authorize(Roles = "Admin,Teacher,Student")]
        public async Task<IActionResult> GetLeaderboard()
        {
            var students = await _studentRepository.GetAllAsync();
            var results = await _resultRepository.GetAllAsync();

            var gradedResults = results
                .Where(r => r.IsGraded || (r.GradingDetails != null && r.GradingDetails.Any()))
                .ToList();

            var entries = students.Select(student =>
            {
                var myResults = gradedResults
                    .Where(r => !string.IsNullOrWhiteSpace(r.StudentCode) &&
                                r.StudentCode.Trim().Equals(student.StudentCode.Trim(), StringComparison.OrdinalIgnoreCase))
                    .ToList();

                int totalXP = myResults.Sum(r =>
                {
                    if (r.TotalScore >= 9) return 150;
                    if (r.TotalScore >= 7) return 100;
                    if (r.TotalScore >= 5) return 60;
                    return 20;
                });

                int level = Math.Max(1, (totalXP / 500) + 1);
                string currentRank = level >= 8 ? "Thách Đấu 💎"
                    : level >= 6 ? "Kim Cương 💠"
                    : level >= 4 ? "Bạch Kim 👑"
                    : level >= 2 ? "Vàng ⭐"
                    : "Bạc 🥈";

                double averageScore = myResults.Any()
                    ? Math.Round(myResults.Average(r => r.TotalScore), 2)
                    : 0;

                int highestScoreCount = myResults.Count(r => r.TotalScore >= 9);

                return new
                {
                    studentCode = student.StudentCode,
                    fullName = student.FullName,
                    className = student.ClassName,
                    totalXP,
                    level,
                    currentRank,
                    highestScoreCount,
                    averageScore
                };
            })
            .OrderByDescending(e => e.totalXP)
            .ThenByDescending(e => e.averageScore)
            .ToList();

            return Ok(entries);
        }

        [HttpPost("import")]
        [Authorize(Roles = "Admin,Teacher")]
        public async Task<IActionResult> ImportStudents([FromBody] List<Student> studentList)
        {
            var existingStudents = await _studentRepository.GetAllAsync();
            var username = User.Identity?.Name ?? string.Empty;

            int maxId = 0;
            foreach (var s in existingStudents)
            {
                if (!string.IsNullOrWhiteSpace(s.StudentCode) && s.StudentCode.StartsWith("HS"))
                {
                    string numberPart = s.StudentCode.Substring(2);
                    if (int.TryParse(numberPart, out int num) && num > maxId)
                    {
                        maxId = num;
                    }
                }
            }

            foreach (var student in studentList)
            {
                if (string.IsNullOrWhiteSpace(student.StudentCode))
                {
                    maxId++;
                    student.StudentCode = $"HS{maxId:D3}";
                }
                else
                {
                    bool isDuplicate = existingStudents.Any(s => s.StudentCode.Trim().ToLower() == student.StudentCode.Trim().ToLower());
                    if (isDuplicate)
                    {
                        return BadRequest($"Lỗi: Mã học sinh '{student.StudentCode}' đã được sử dụng cho một học sinh khác!");
                    }
                }

                student.CreatedBy = username;
                await _studentRepository.CreateAsync(student);
            }

            return Ok(new { message = "Đã nhập danh sách học sinh thành công!" });
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin,Teacher")]
        public async Task<IActionResult> Delete(string id)
        {
            var existing = await _studentRepository.GetByIdAsync(id);
            if (existing == null) return NotFound("Không tìm thấy học sinh này!");

            var role = User.FindFirst(ClaimTypes.Role)?.Value;

            if (role == AppRoles.Teacher)
            {
                var username = User.Identity?.Name;
                var teacher = await GetCurrentTeacherAsync();
                var allowedClasses = teacher?.AllowedClasses?.Select(c => c.ToLower().Trim()).ToList() ?? new List<string>();

                bool canDelete = (existing.CreatedBy == username) ||
                                 (!string.IsNullOrWhiteSpace(existing.ClassName) && allowedClasses.Contains(existing.ClassName.ToLower().Trim()));

                if (!canDelete)
                {
                    return StatusCode(403, "Bạn không có quyền xóa học sinh của lớp khác!");
                }
            }

            await _studentRepository.DeleteAsync(id);
            return Ok(new { message = "Đã xóa học sinh vĩnh viễn!" });
        }

        [HttpGet("my-grades")]
        [Authorize(Roles = "Student")]
        public async Task<IActionResult> GetMyGrades()
        {
            var studentCode = User.FindFirst("ReferenceId")?.Value;
            if (string.IsNullOrEmpty(studentCode))
                return BadRequest("Tài khoản của bạn chưa được liên kết với mã học sinh nào trên hệ thống.");

            var students = await _studentRepository.GetAllAsync();
            var profile = students.FirstOrDefault(s => s.StudentCode.ToLower() == studentCode.ToLower());

            if (profile == null)
                return NotFound("Hồ sơ học sinh không tồn tại hoặc đã bị xóa.");

            var allResults = await _resultRepository.GetAllAsync();
            var myResults = allResults.Where(r =>
                !string.IsNullOrEmpty(r.StudentCode) &&
                r.StudentCode.ToLower() == studentCode.ToLower()
            ).ToList();

            var allRubrics = await _rubricRepository.GetAllAsync();

            int totalExams = myResults.Count;
            double averageScore = totalExams > 0 ? myResults.Average(r => r.TotalScore) : 0;
            int passedExams = myResults.Count(r => r.TotalScore >= 5.0);

            var recentProgress = myResults
                .OrderByDescending(r => r.GradedAt)
                .Take(5)
                .Select(r => new
                {
                    ExamName = allRubrics.FirstOrDefault(rub => rub.Id == r.TestId)?.Title ?? "Bài kiểm tra",
                    Score = r.TotalScore,
                    Date = r.GradedAt
                }).Reverse().ToList();

            return Ok(new
            {
                Profile = new
                {
                    profile.StudentCode,
                    profile.FullName,
                    profile.ClassName
                },
                Stats = new
                {
                    TotalExamsTaken = totalExams,
                    AverageScore = Math.Round(averageScore, 2),
                    PassedExams = passedExams,
                    FailedExams = totalExams - passedExams
                },
                RecentProgress = recentProgress,
                ScoreColumns = profile.ExtraAttributes
            });
        }
    }
}
