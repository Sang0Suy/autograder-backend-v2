using AutoGrader.Application.Interfaces;
using AutoGrader.Domain.Constants;
using AutoGrader.Domain.DTOs;
using AutoGrader.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace AutoGrader.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly IRepository<User> _userRepository;
        private readonly IConfiguration _configuration;

        public AuthController(IRepository<User> userRepository, IConfiguration configuration)
        {
            _userRepository = userRepository;
            _configuration = configuration;
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            string safeUsername = request.Username?.Trim() ?? "";

            var users = await _userRepository.GetAllAsync();
            var user = users.FirstOrDefault(u => !string.IsNullOrEmpty(u.Username) && u.Username.Equals(safeUsername, StringComparison.OrdinalIgnoreCase));

            if (user == null)
            {
                if (safeUsername.ToLower() == "admin" && request.Password == "123456")
                {
                    user = new User
                    {
                        Username = "admin",
                        PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                        FullName = "Quản trị viên",
                        Role = AppRoles.Admin
                    };
                    await _userRepository.CreateAsync(user);

                    users = await _userRepository.GetAllAsync();
                    user = users.FirstOrDefault(u => !string.IsNullOrEmpty(u.Username) && u.Username.Equals("admin", StringComparison.OrdinalIgnoreCase)) ?? user;
                }
                else
                {
                    return Unauthorized("Tài khoản không tồn tại!");
                }
            }
            else
            {
                bool isPasswordValid = BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash);
                if (!isPasswordValid) return Unauthorized("Mật khẩu không chính xác!");
            }

            var safeId = string.IsNullOrEmpty(user.Id) ? Guid.NewGuid().ToString() : user.Id;
            var token = GenerateJwtToken(safeId, user.Username, user.FullName, user.Role, user.ReferenceId);

            return Ok(new
            {
                token,
                role = user.Role,
                username = user.Username,
                fullName = user.FullName,
                email = user.Email,
                phone = user.Phone,
                referenceId = user.ReferenceId,
                message = $"Chào mừng {user.FullName}!"
            });
        }

        [HttpPost("register")]
        [Authorize(Roles = AppRoles.Admin)]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            string safeUsername = request.Username?.Trim() ?? "";
            var users = await _userRepository.GetAllAsync();
            if (users.Any(u => !string.IsNullOrEmpty(u.Username) && u.Username.Equals(safeUsername, StringComparison.OrdinalIgnoreCase)))
                return BadRequest("Tên đăng nhập đã tồn tại!");

            var newUser = new User
            {
                Username = safeUsername,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
                FullName = request.FullName,
                Role = request.Role,
                ReferenceId = request.ReferenceId
            };

            await _userRepository.CreateAsync(newUser);
            return Ok(new { message = $"Đã tạo tài khoản {request.Role} thành công!" });
        }

        private string GenerateJwtToken(string userId, string username, string fullName, string role, string? referenceId)
        {
            var jwtSettings = _configuration.GetSection("Jwt");
            var key = new SymmetricSecurityKey(Encoding.ASCII.GetBytes(jwtSettings["Key"]!));

            var claims = new List<Claim>
            {
                new Claim("UserId", userId),
                new Claim(JwtRegisteredClaimNames.Sub, username),
                new Claim(ClaimTypes.Name, username),
                new Claim("FullName", fullName),
                new Claim(ClaimTypes.Role, role),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };

            if (!string.IsNullOrEmpty(referenceId)) claims.Add(new Claim("ReferenceId", referenceId));

            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(claims),
                Expires = DateTime.UtcNow.AddHours(2),
                Issuer = jwtSettings["Issuer"],
                Audience = jwtSettings["Audience"],
                SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256Signature)
            };

            var tokenHandler = new JwtSecurityTokenHandler();
            var token = tokenHandler.CreateToken(tokenDescriptor);
            return tokenHandler.WriteToken(token);
        }

        [HttpGet("users")]
        [Authorize(Roles = $"{AppRoles.Admin},{AppRoles.Teacher}")]
        public async Task<IActionResult> GetAllUsers()
        {
            var users = await _userRepository.GetAllAsync();
            var safeUsers = users.Select(u => new
            {
                u.Id,
                u.Username,
                u.FullName,
                u.Email,
                u.Phone,
                u.Role,
                u.ReferenceId,
                u.AllowedClasses
            });
            return Ok(safeUsers);
        }

        [HttpDelete("users/{id}")]
        [Authorize(Roles = AppRoles.Admin)]
        public async Task<IActionResult> DeleteUser(string id)
        {
            await _userRepository.DeleteAsync(id);
            return Ok(new { message = "Đã xóa tài khoản!" });
        }

        [HttpPut("{id}/assign-classes")]
        [Authorize(Roles = AppRoles.Admin)]
        public async Task<IActionResult> AssignClassesToTeacher(string id, [FromBody] List<string> allowedClasses)
        {
            var teacher = await _userRepository.GetByIdAsync(id);
            if (teacher == null) return NotFound("Không tìm thấy giáo viên.");

            var cleanClasses = allowedClasses
                .Select(c => c.Trim().ToLower())
                .Distinct()
                .ToList();

            teacher.AllowedClasses = cleanClasses;
            await _userRepository.UpdateAsync(id, teacher);

            return Ok(new { Message = "Đã cập nhật phân công lớp thành công!", AllowedClasses = cleanClasses });
        }

        private bool IsSelfOrAdmin(string targetUsername)
        {
            if (User.IsInRole(AppRoles.Admin)) return true;
            var currentUsername = User.Identity?.Name;
            return !string.IsNullOrWhiteSpace(currentUsername) &&
                   string.Equals(currentUsername.Trim(), targetUsername.Trim(), StringComparison.OrdinalIgnoreCase);
        }

        [HttpGet("profile/{username}")]
        [Authorize]
        public async Task<IActionResult> GetProfile(string username)
        {
            string safeUsername = username?.Trim() ?? "";
            if (!IsSelfOrAdmin(safeUsername)) return Forbid();

            var users = await _userRepository.GetAllAsync();
            var user = users.FirstOrDefault(u => !string.IsNullOrEmpty(u.Username) && u.Username.Equals(safeUsername, StringComparison.OrdinalIgnoreCase));

            if (user == null)
            {
                return NotFound(new { message = $"Không tìm thấy tài khoản '{safeUsername}'!" });
            }

            return Ok(new
            {
                username = user.Username,
                fullName = user.FullName ?? "",
                email = user.Email ?? "",
                phone = user.Phone ?? "",
                role = user.Role ?? ""
            });
        }

        [HttpPost("change-password")]
        [Authorize]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            string safeUsername = dto.Username?.Trim() ?? "";
            if (!IsSelfOrAdmin(safeUsername)) return Forbid();

            var users = await _userRepository.GetAllAsync();
            var user = users.FirstOrDefault(u => !string.IsNullOrEmpty(u.Username) && u.Username.Equals(safeUsername, StringComparison.OrdinalIgnoreCase));

            if (user == null)
            {
                return NotFound(new { message = $"Không tìm thấy tài khoản '{safeUsername}' trong Database!" });
            }

            bool isPasswordCorrect = BCrypt.Net.BCrypt.Verify(dto.OldPassword, user.PasswordHash);
            if (!isPasswordCorrect)
            {
                return BadRequest(new { message = "Mật khẩu hiện tại không chính xác!" });
            }

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
            await _userRepository.UpdateAsync(user.Id!, user);

            return Ok(new
            {
                message = "Đổi mật khẩu thành công!",
                fullName = user.FullName ?? "",
                email = user.Email ?? "",
                phone = user.Phone ?? ""
            });
        }

        [HttpPut("profile")]
        [Authorize]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto dto)
        {
            string safeUsername = dto.Username?.Trim() ?? "";
            if (!IsSelfOrAdmin(safeUsername)) return Forbid();

            var users = await _userRepository.GetAllAsync();
            var user = users.FirstOrDefault(u => !string.IsNullOrEmpty(u.Username) && u.Username.Equals(safeUsername, StringComparison.OrdinalIgnoreCase));

            if (user == null)
            {
                return NotFound(new { message = $"Không tìm thấy tài khoản '{safeUsername}' trong Database!" });
            }

            if (!string.IsNullOrWhiteSpace(dto.FullName))
            {
                user.FullName = dto.FullName.Trim();
            }
            user.Email = dto.Email?.Trim() ?? user.Email;
            user.Phone = dto.Phone?.Trim() ?? user.Phone;

            await _userRepository.UpdateAsync(user.Id!, user);

            return Ok(new
            {
                message = "Cập nhật hồ sơ thành công!",
                fullName = user.FullName ?? "",
                email = user.Email ?? "",
                phone = user.Phone ?? ""
            });
        }

        public class LoginRequest { public string Username { get; set; } = ""; public string Password { get; set; } = ""; }
        public class RegisterRequest { public string Username { get; set; } = ""; public string Password { get; set; } = ""; public string FullName { get; set; } = ""; public string Role { get; set; } = ""; public string? ReferenceId { get; set; } }
    }
}
