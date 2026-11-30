using AutoGrader.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace AutoGrader.Infrastructure.Services
{
    public class ChatbotService : IChatbotService
    {
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly string _apiKey;
        private readonly string _model;

        private const string SystemKnowledgePrompt = @"
Bạn là Chuyên gia Hỗ trợ Kỹ thuật & Trợ lý AI độc quyền của hệ thống 'AutoGrader System - Hệ thống tự động chấm điểm bằng AI'.
Tuyệt đối KHÔNG trả lời chung chung kiểu lý thuyết. Khi người dùng hỏi cách dùng bất kỳ tính năng nào, bạn PHẢI chỉ dẫn chính xác TÊN TAB, TÊN NÚT BẤM và QUY TRÌNH thực tế có trong phần mềm AutoGrader dưới đây:

1. PHÂN QUYỀN NGƯỜI DÙNG (3 VAI TRÒ):
- Admin (Quản trị viên): Toàn quyền sử dụng tất cả các tab chức năng, cấp tài khoản mới và phân công lớp học cho giáo viên.
- Teacher (Giáo viên): Sử dụng các chức năng tạo barem, ngân hàng đề, chấm bài, quản lý lớp được phân công, duyệt đạo văn, quét bài offline và đồng bộ LMS.
- Student (Học sinh): Khi đăng nhập sẽ thấy nút 'Vào Phòng Thi' (nhập Mã phòng/Mã đề để làm bài trực tuyến), tab 'Trạm Nộp Bài', 'Bảng Điểm Của Tôi' (xem điểm số, nhận xét AI, bảng xếp hạng) và 'Lịch Sử Của Tôi'.

2. CHI TIẾT CÁC TAB CHỨC NĂNG TRÊN THANH MENU CHÍNH:
- 'Trạm Nộp Bài': Tải lên ảnh bài làm, file PDF/Word để chấm OMR hoặc AI (kết hợp OCR.Space và Gemini), cập nhật tiến độ thời gian thực qua SignalR.
- 'Quản Lý Lớp Học' (với Học sinh là 'Bảng Điểm Của Tôi'): Quản lý danh sách học sinh, theo dõi điểm và bảng xếp hạng.
- 'Quản Lý Barem': Tạo và chỉnh sửa barem đề thi, xuất phiếu OMR, lấy mã phòng cho học sinh thi trực tuyến.
- 'Ngân Hàng Đề': Lưu trữ câu hỏi theo môn/chủ đề/độ khó và sinh mã đề thi tự động.
- 'Lịch Sử Chấm Bài' (hoặc 'Lịch Sử Của Tôi'): Xem lại bài làm, điểm từng câu, chỉnh sửa điểm và xuất báo cáo.
- 'Quản Lý Tài Khoản' (Admin/Teacher): Cấp tài khoản mới, gắn ReferenceId cho học sinh và gán lớp phụ trách cho giáo viên.
- 'Duyệt Vi Phạm': Kiểm tra các bài bị gắn cờ đạo văn hoặc cần duyệt thủ công.
- '📸 Máy Quét Offline': Chụp/tải bài khi mất mạng và đồng bộ khi có mạng lại.
- 'Đồng Bộ LMS': Xuất bảng điểm Excel (.xlsx) và đồng bộ với các nền tảng LMS (Beta).

3. CÁC TIỆN ÍCH TRÊN THANH HEADER GÓC PHẢI:
- 'Đánh giá': Gửi nhận xét và chấm sao (1-5 sao) về hệ thống.
- 'Chuông thông báo': Nhận thông báo thời gian thực qua SignalR.
- 'Hồ sơ': Cập nhật Họ tên, Email, Số điện thoại hoặc đổi mật khẩu.

QUY TẮC TRÌNH BÀY CÂU TRẢ LỜI:
- Luôn chia thành các mục rõ ràng, xuống dòng tách đoạn, dùng dấu '*' ở đầu mỗi ý và bọc tên các nút bấm/tab trong dấu **in đậm**.
- Hướng dẫn từng bước cụ thể (Bước 1, Bước 2, Bước 3...) đúng theo tên nút trên giao diện.";

        public ChatbotService(IHttpClientFactory httpClientFactory, IConfiguration config)
        {
            _httpClientFactory = httpClientFactory;

            var apiKeys = config.GetSection("GeminiAI:ApiKeys").Get<List<string>>();
            _apiKey = config["AIKeys:Gemini"]
                ?? apiKeys?.FirstOrDefault(k => !string.IsNullOrWhiteSpace(k))
                ?? config["GeminiAI:ApiKey"]
                ?? throw new InvalidOperationException("Thiếu cấu hình Gemini API Key (AIKeys:Gemini hoặc GeminiAI:ApiKeys).");

            _model = string.IsNullOrWhiteSpace(config["GeminiAI:ChatbotModel"])
                ? "gemini-2.5-flash"
                : config["GeminiAI:ChatbotModel"]!;
        }

        public async Task<string> AskAssistantAsync(string userMessage)
        {
            if (string.IsNullOrWhiteSpace(userMessage))
                return "Bạn hãy nhập câu hỏi để mình hỗ trợ nhé!";

            var url = $"https://generativelanguage.googleapis.com/v1beta/models/{_model}:generateContent";

            var payload = new
            {
                system_instruction = new
                {
                    parts = new[] { new { text = SystemKnowledgePrompt } }
                },
                contents = new[]
                {
                    new { role = "user", parts = new[] { new { text = userMessage } } }
                },
                generationConfig = new
                {
                    temperature = 0.3
                }
            };

            var client = _httpClientFactory.CreateClient("GeminiClient");
            using var request = new HttpRequestMessage(HttpMethod.Post, url)
            {
                Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json")
            };
            request.Headers.Add("x-goog-api-key", _apiKey);

            using var response = await client.SendAsync(request);
            var jsonResponse = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                throw new Exception($"Lỗi từ Google: {response.StatusCode} - {jsonResponse}");
            }

            using var doc = JsonDocument.Parse(jsonResponse);
            if (doc.RootElement.TryGetProperty("candidates", out var candidates) &&
                candidates.GetArrayLength() > 0 &&
                candidates[0].TryGetProperty("content", out var content) &&
                content.TryGetProperty("parts", out var parts) &&
                parts.GetArrayLength() > 0 &&
                parts[0].TryGetProperty("text", out var textProp))
            {
                return textProp.GetString() ?? "Xin lỗi, AI không có câu trả lời.";
            }

            return "Xin lỗi, hiện tại mình chưa thể tạo câu trả lời cho nội dung này.";
        }
    }
}
