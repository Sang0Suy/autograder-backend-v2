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

        // BỘ TRI THỨC NỘI BỘ CHUYÊN SÂU CỦA HỆ THỐNG AUTOGRADER
        private const string SystemKnowledgePrompt = @"
Bạn là Chuyên gia Hỗ trợ Kỹ thuật & Trợ lý AI độc quyền của hệ thống 'AutoGrader System - Hệ thống tự động chấm điểm bằng AI'.
Tuyệt đối KHÔNG trả lời chung chung kiểu lý thuyết. Khi người dùng hỏi cách dùng bất kỳ tính năng nào, bạn PHẢI chỉ dẫn chính xác TÊN TAB, TÊN NÚT BẤM và QUY TRÌNH thực tế có trong phần mềm AutoGrader dưới đây:

1. PHÂN QUYỀN NGƯỜI DÙNG (3 VAI TRÒ):
- Admin (Quản trị viên): Toàn quyền sử dụng tất cả 8 tab chức năng, cấp tài khoản mới và phân công lớp học cho giáo viên.
- Teacher (Giáo viên): Sử dụng các chức năng tạo barem, chấm bài, quản lý lớp được phân công, duyệt đạo văn, quét bài offline và đồng bộ LMS.
- Student (Học sinh): Khi đăng nhập sẽ thấy nút 'Vào Phòng Thi' (nhập Mã phòng/Mã đề để làm bài trực tuyến), tab 'Trạm Nộp Bài', 'Bảng Điểm Của Tôi' (xem điểm số, nhận xét AI, lộ trình học tập cá nhân hóa) và 'Lịch Sử Của Tôi'.

2. CHI TIẾT 8 TAB CHỨC NĂNG TRÊN THANH MENU CHÍNH:
- Tab 1: 'Trạm Nộp Bài':
  + Dùng để tải lên hình ảnh bài làm, file PDF hoặc bài tự luận/trắc nghiệm để AI Vision kết hợp OCR.Space và Gemini chấm điểm tự động.
  + Hỗ trợ chấm hàng loạt (Batch Grading) chạy ngầm qua Hangfire và thông báo kết quả thời gian thực qua chuông thông báo (SignalR).
- Tab 2: 'Quản Lý Lớp Học' (Đối với Học sinh hiển thị là 'Bảng Điểm Của Tôi'):
  + Giáo viên/Admin dùng để quản lý danh sách học sinh theo từng lớp, thêm/sửa/xóa học sinh, theo dõi tiến độ nộp bài và thống kê điểm số.
- Tab 3: 'Quản Lý Barem' (Quản Lý Barem & Đề Thi):
  + Bấm nút '+ Tạo Đề Thi Mới' để soạn đề thi trắc nghiệm hoặc tự luận, thiết lập đáp án và thang điểm (Barem), phân loại đề (Thường xuyên, 15p, 45p, Thi).
  + Trên từng đề thi có các nút công cụ: 'Tạo Mã Đề' (xáo trộn câu hỏi/đáp án), 'In Đề', 'Phiếu' (xuất phiếu trả lời trắc nghiệm OMR), 'Chấm Thử', 'Thi Thử' và 'Copy Link' (lấy mã phòng cho học sinh thi online).
- Tab 4: 'Lịch Sử Chấm Bài' (Hoặc 'Lịch Sử Của Tôi'):
  + Lưu trữ toàn bộ kết quả chấm thi, điểm số từng câu, nhận xét chi tiết của AI, cho phép giáo viên xem lại bài làm, chỉnh sửa điểm (Correction Rule) và xuất báo cáo.
- Tab 5: 'Quản Lý Tài Khoản' (Chỉ dành cho Admin/Teacher):
  + Cấp tài khoản mới (Admin, Teacher, Student), gắn Mã học sinh (ReferenceId) cho tài khoản Student, xóa tài khoản và gán danh sách lớp phụ trách (Assign Classes) cho từng Giáo viên.
- Tab 6: 'Duyệt Vi Phạm' (Chống Đạo Văn):
  + Hệ thống tự động đối chiếu độ tương đồng giữa các bài làm để phát hiện sao chép hoặc bất thường, cắm cờ đỏ các bài có độ tin cậy thấp để giáo viên xét duyệt.
- Tab 7: '📸 Máy Quét Offline':
  + Dùng camera hoặc tải ảnh chụp phiếu trả lời trắc nghiệm giấy (OMR) để hệ thống tự động nhận diện ô tô chì, đối chiếu với mã đề và chấm điểm tức thì mà không cần máy chấm chuyên dụng.
- Tab 8: 'Đồng Bộ LMS' (Hệ Sinh Thái Giáo Dục - Headless LMS):
  + Liên kết với 3 nền tảng: Google Classroom (OAuth 2.0), Microsoft Teams, và Moodle LMS (chuẩn LTI 1.3 / SCORM), bảo mật bằng mã hóa AES-256.
  + Cách dùng: Bấm 'Kết Nối Ngay' ở nền tảng tương ứng -> Bấm 'Kéo Danh Sách' để đồng bộ danh sách học sinh về AutoGrader -> Sau khi chấm thi xong, bấm 'Đẩy Điểm Lên LMS' để tự động cập nhật điểm lên sổ điểm của trường.

3. CÁC TIỆN ÍCH TRÊN THANH HEADER GÓC PHẢI:
- Nút 'Trang chủ': Quay về trang giới thiệu (Landing Page) mà không bị mất phiên đăng nhập.
- Nút 'Đánh giá': Gửi nhận xét và chấm sao (1-5 sao) về hệ thống.
- Biểu tượng 'Chuông thông báo': Nhận thông báo thời gian thực (SignalR) khi AI chấm xong bài.
- Nút 'Hồ sơ': Xem và cập nhật Họ tên, Email, Số điện thoại hoặc chuyển sang tab 'Đổi Mật Khẩu' để thay đổi mật khẩu bảo mật.

QUY TẮC TRÌNH BÀY CÂU TRẢ LỜI:
- Luôn chia thành các mục rõ ràng, xuống dòng tách đoạn, dùng dấu '*' ở đầu mỗi ý và bọc tên các nút bấm/tab trong dấu **in đậm** (ví dụ: **Quản Lý Barem**, **Đẩy Điểm Lên LMS**).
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