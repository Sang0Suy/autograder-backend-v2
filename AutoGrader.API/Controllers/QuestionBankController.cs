using AutoGrader.Application.Interfaces;
using AutoGrader.Domain;
using AutoGrader.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AutoGrader.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin,Teacher")]
    public class QuestionBankController : ControllerBase
    {
        private readonly IRepository<QuestionBankItem> _questionRepo;
        private readonly IRepository<Rubric> _rubricRepo;

        public QuestionBankController(IRepository<QuestionBankItem> questionRepo, IRepository<Rubric> rubricRepo)
        {
            _questionRepo = questionRepo;
            _rubricRepo = rubricRepo;
        }

        [HttpPost("add")]
        public async Task<IActionResult> AddQuestion([FromBody] QuestionBankItem question)
        {
            if (string.IsNullOrWhiteSpace(question.Content) || string.IsNullOrWhiteSpace(question.Subject))
                return BadRequest("Nội dung và môn học không được để trống.");

            try
            {
                question.Id = null;
                question.CreatedAt = DateTime.UtcNow;
                await _questionRepo.CreateAsync(question);
                return Ok(new { message = "Đã thêm câu hỏi vào ngân hàng thành công!", question });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Lỗi server: {ex.Message}");
            }
        }

        [HttpGet("all")]
        public async Task<IActionResult> GetAllQuestions()
        {
            var questions = await _questionRepo.GetAllAsync();
            return Ok(questions.OrderByDescending(q => q.CreatedAt));
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteQuestion(string id)
        {
            var existing = await _questionRepo.GetByIdAsync(id);
            if (existing == null) return NotFound("Không tìm thấy câu hỏi.");

            await _questionRepo.DeleteAsync(id);
            return Ok(new { message = "Đã xóa câu hỏi." });
        }

        public class GenerateTestRequest
        {
            public string Title { get; set; } = string.Empty;
            public string Subject { get; set; } = string.Empty;
            public int EasyCount { get; set; }
            public int MediumCount { get; set; }
            public int HardCount { get; set; }
            public int NumberOfVersions { get; set; } = 1;
        }

        [HttpPost("generate-test")]
        public async Task<IActionResult> GenerateTestFromBank([FromBody] GenerateTestRequest request)
        {
            if (request.NumberOfVersions < 1 || request.NumberOfVersions > 20)
                return BadRequest("Số mã đề phải từ 1 đến 20.");

            try
            {
                var allQuestions = await _questionRepo.GetAllAsync();
                var subjectQuestions = allQuestions
                    .Where(q => !string.IsNullOrEmpty(q.Subject) &&
                                q.Subject.Equals(request.Subject.Trim(), StringComparison.OrdinalIgnoreCase))
                    .ToList();

                var easyPool = subjectQuestions.Where(q => q.DifficultyLevel == "Dễ").ToList();
                var mediumPool = subjectQuestions.Where(q => q.DifficultyLevel == "Trung Bình").ToList();
                var hardPool = subjectQuestions.Where(q => q.DifficultyLevel == "Khó" || q.DifficultyLevel == "Cực Khó").ToList();

                if (easyPool.Count < request.EasyCount || mediumPool.Count < request.MediumCount || hardPool.Count < request.HardCount)
                    return BadRequest("Ngân hàng không đủ câu hỏi theo cấu trúc bạn yêu cầu!");

                var generatedTests = new List<Rubric>();

                for (int v = 0; v < request.NumberOfVersions; v++)
                {
                    var selectedEasy = easyPool.OrderBy(_ => Random.Shared.Next()).Take(request.EasyCount);
                    var selectedMedium = mediumPool.OrderBy(_ => Random.Shared.Next()).Take(request.MediumCount);
                    var selectedHard = hardPool.OrderBy(_ => Random.Shared.Next()).Take(request.HardCount);

                    var finalQuestions = selectedEasy.Concat(selectedMedium).Concat(selectedHard)
                        .OrderBy(_ => Random.Shared.Next())
                        .ToList();

                    var rubricQuestions = finalQuestions.Select((q, i) => new QuestionItem
                    {
                        Order = i + 1,
                        Content = q.Content,
                        QuestionType = q.QuestionType,
                        Options = q.QuestionType == "MultipleChoice" && q.Options != null ? string.Join("|", q.Options) : "",
                        CorrectAnswer = q.CorrectAnswer,
                        MaxScore = q.DefaultScore,
                        Difficulty = q.DifficultyLevel
                    }).ToList();

                    var newRubric = new Rubric
                    {
                        Title = request.NumberOfVersions > 1 ? $"{request.Title} - Mã đề 0{v + 1}" : request.Title,
                        CreatedAt = DateTime.UtcNow,
                        CreatedBy = User.Identity?.Name,
                        Questions = rubricQuestions
                    };

                    await _rubricRepo.CreateAsync(newRubric);
                    generatedTests.Add(newRubric);
                }

                return Ok(new
                {
                    message = $"Đã sinh thành công {request.NumberOfVersions} mã đề thi!",
                    tests = generatedTests
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Lỗi hệ thống: {ex.Message}");
            }
        }
    }
}