using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Text;
using System.Text.Json;

namespace AutoGrader.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class TutorController : ControllerBase
    {
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IConfiguration _configuration;

        public TutorController(IHttpClientFactory httpClientFactory, IConfiguration configuration)
        {
            _httpClientFactory = httpClientFactory;
            _configuration = configuration;
        }

        private (string apiKey, string apiUrl) GetGeminiConfig(bool forceAudioCapableModel = false)
        {
            var apiKeys = _configuration.GetSection("GeminiAI:ApiKeys").Get<List<string>>();
            var activeKey = apiKeys?.FirstOrDefault(k => !string.IsNullOrWhiteSpace(k))
                ?? _configuration["GeminiAI:ApiKey"]
                ?? _configuration["AIKeys:Gemini"];

            if (string.IsNullOrWhiteSpace(activeKey))
                throw new InvalidOperationException("Chưa cấu hình Gemini API Key.");

            var apiUrl = forceAudioCapableModel
                ? (_configuration["GeminiAI:AudioUrl"] ?? "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=")
                : _configuration["GeminiAI:Url"];

            if (string.IsNullOrWhiteSpace(apiUrl))
                apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=";

            return (activeKey, apiUrl);
        }

        private static string ExtractGeminiText(string responseString)
        {
            using var doc = JsonDocument.Parse(responseString);
            if (!doc.RootElement.TryGetProperty("candidates", out var candidates) || candidates.GetArrayLength() == 0)
                throw new InvalidOperationException("Gemini không trả về nội dung hợp lệ.");

            var first = candidates[0];
            if (!first.TryGetProperty("content", out var content) ||
                !content.TryGetProperty("parts", out var parts) ||
                parts.GetArrayLength() == 0)
            {
                throw new InvalidOperationException("Phản hồi từ Gemini không có nội dung text.");
            }

            return parts[0].GetProperty("text").GetString() ?? string.Empty;
        }

        public class ChatMessage
        {
            public string Role { get; set; } = string.Empty;
            public string Text { get; set; } = string.Empty;
        }

        public class TutorRequest
        {
            public int QuestionNumber { get; set; }
            public string StudentAnswer { get; set; } = string.Empty;
            public string AiFeedback { get; set; } = string.Empty;
            public List<ChatMessage> History { get; set; } = new();
            public string NewMessage { get; set; } = string.Empty;
        }

        [HttpPost("ask")]
        [Authorize(Roles = "Student")]
        public async Task<IActionResult> AskTutor([FromBody] TutorRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.NewMessage))
                return BadRequest(new { message = "Tin nhắn không được để trống." });

            try
            {
                var (activeKey, apiUrl) = GetGeminiConfig();

                string systemInstruction = $@"
                    Bạn là một gia sư AI thân thiện, kiên nhẫn và khuyến khích học sinh.
                    Học sinh đang hỏi bạn về Câu số {request.QuestionNumber} trong bài kiểm tra của họ.
                    - BÀI LÀM CỦA HỌC SINH: '{request.StudentAnswer}'
                    - ĐÁNH GIÁ CỦA HỆ THỐNG TRƯỚC ĐÓ: '{request.AiFeedback}'

                    Quy tắc cốt lõi:
                    1. Xưng 'thầy/cô' hoặc 'mình', gọi học sinh là 'em' hoặc 'bạn'.
                    2. KHÔNG BAO GIỜ giải hộ hoặc đưa đáp án ngay lập tức. Hãy đặt câu hỏi gợi mở để học sinh tự nhận ra cái sai.
                    3. Giải thích ngắn gọn, dễ hiểu, dùng biểu tượng cảm xúc (emoji) thân thiện.
                    4. Trả lời bằng định dạng Markdown.";

                var contents = new List<object>
                {
                    new { role = "user", parts = new[] { new { text = systemInstruction } } },
                    new { role = "model", parts = new[] { new { text = "Chào em! Thầy/cô đã nắm được bài làm của em rồi. Em có thắc mắc gì về câu này nào?" } } }
                };

                if (request.History != null)
                {
                    foreach (var msg in request.History)
                    {
                        var role = msg.Role == "model" ? "model" : "user";
                        contents.Add(new { role, parts = new[] { new { text = msg.Text } } });
                    }
                }

                contents.Add(new { role = "user", parts = new[] { new { text = request.NewMessage } } });

                var jsonContent = new StringContent(JsonSerializer.Serialize(new { contents }), Encoding.UTF8, "application/json");
                var client = _httpClientFactory.CreateClient("GeminiClient");
                using var response = await client.PostAsync($"{apiUrl}{activeKey}", jsonContent);
                var responseString = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                    return StatusCode((int)response.StatusCode, new { message = $"Lỗi từ Gemini: {responseString}" });

                return Ok(new { reply = ExtractGeminiText(responseString) });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Gia sư AI đang bận: {ex.Message}" });
            }
        }

        [HttpPost("voice-to-text")]
        [Authorize(Roles = "Admin,Teacher")]
        public async Task<IActionResult> ConvertVoiceToText(IFormFile audioFile)
        {
            if (audioFile == null || audioFile.Length == 0)
                return BadRequest(new { message = "Không tìm thấy file ghi âm." });

            if (audioFile.Length < 1000)
                return BadRequest(new { message = "File ghi âm quá ngắn hoặc không có âm thanh. Vui lòng kiểm tra micro và thử lại." });

            try
            {
                var (activeKey, apiUrl) = GetGeminiConfig(forceAudioCapableModel: true);

                using var ms = new MemoryStream();
                await audioFile.CopyToAsync(ms);
                var base64Audio = Convert.ToBase64String(ms.ToArray());

                // Tách bỏ tham số ";codecs=opus" nếu trình duyệt gửi kèm để Gemini nhận đúng MIME type chuẩn
                var rawMime = string.IsNullOrWhiteSpace(audioFile.ContentType) ? "audio/webm" : audioFile.ContentType;
                var mimeType = rawMime.Split(';')[0].Trim();
                if (mimeType == "application/octet-stream") mimeType = "audio/webm";

                var payload = new
                {
                    contents = new[]
                    {
                        new
                        {
                            parts = new object[]
                            {
                                new
                                {
                                    text = "Hãy nghe CHÍNH XÁC nội dung giọng nói trong đoạn ghi âm đính kèm và chuyển thành lời nhận xét của giáo viên bằng tiếng Việt.\n" +
                                           "Quy tắc bắt buộc:\n" +
                                           "1. Phải giữ nguyên đúng ý khen hoặc chê mà giáo viên đã nói trong file âm thanh, chỉ chỉnh nhẹ câu chữ cho lịch sự, chuẩn sư phạm.\n" +
                                           "2. Nếu file âm thanh im lặng, chỉ có tiếng ồn hoặc không nghe rõ giọng nói tiếng Việt, CHỈ trả về đúng chuỗi: [KHONG_NGHE_RO]. Tuyệt đối KHÔNG tự bịa nội dung nhận xét.\n" +
                                           "3. Chỉ trả về đoạn văn nhận xét, không thêm lời chào hay giải thích."
                                },
                                new { inline_data = new { mime_type = mimeType, data = base64Audio } }
                            }
                        }
                    },
                    generationConfig = new
                    {
                        temperature = 0.1
                    }
                };

                var client = _httpClientFactory.CreateClient("GeminiClient");
                var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
                using var response = await client.PostAsync($"{apiUrl}{activeKey}", content);
                var responseString = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                    return StatusCode((int)response.StatusCode, new { message = $"Lỗi từ Gemini: {responseString}" });

                var generatedText = ExtractGeminiText(responseString).Trim();

                if (generatedText.Contains("[KHONG_NGHE_RO]", StringComparison.OrdinalIgnoreCase))
                {
                    return BadRequest(new { message = "AI không nghe rõ giọng nói trong bản ghi âm (file có thể bị im lặng hoặc micro chưa thu tiếng). Vui lòng nói gần micro hơn và thử lại." });
                }

                return Ok(new { text = generatedText });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Lỗi server: {ex.Message}" });
            }
        }
    }
}
