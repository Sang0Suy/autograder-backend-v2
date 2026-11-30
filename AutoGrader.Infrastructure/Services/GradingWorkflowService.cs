using AutoGrader.Application.DTOs;
using AutoGrader.Application.Interfaces;
using AutoGrader.Domain.Entities;
using DocumentFormat.OpenXml.Packaging;
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace AutoGrader.Infrastructure.Services
{
    public class GradingWorkflowService : IGradingWorkflowService
    {
        private readonly IOcrService _ocrService;
        private readonly IAIGradingService _aiGradingService;
        private readonly IRepository<StudentResult> _studentResultRepo;
        private readonly IRepository<Rubric> _rubricRepo;
        private readonly IRepository<Student> _studentRepo;
        private readonly IImageUploadService _imageUploadService;
        private readonly IOmrScannerService _omrScannerService;
        private readonly IGradingTaskQueue _taskQueue;
        private readonly IGradingNotificationService _notificationService;

        public GradingWorkflowService(
             IOcrService ocrService,
             IAIGradingService aiGradingService,
             IRepository<StudentResult> studentResultRepo,
             IRepository<Rubric> rubricRepo,
             IRepository<Student> studentRepo,
             IImageUploadService imageUploadService,
             IOmrScannerService omrScannerService,
             IGradingTaskQueue taskQueue,
             IGradingNotificationService notificationService)
        {
            _ocrService = ocrService;
            _aiGradingService = aiGradingService;
            _studentResultRepo = studentResultRepo;
            _rubricRepo = rubricRepo;
            _studentRepo = studentRepo;
            _imageUploadService = imageUploadService;
            _omrScannerService = omrScannerService;
            _taskQueue = taskQueue;
            _notificationService = notificationService;
        }

        private string GenerateHashFromStream(Stream stream)
        {
            using var sha256 = SHA256.Create();
            var hash = sha256.ComputeHash(stream);
            return Convert.ToBase64String(hash);
        }

        public async Task<AIGradingResult> ProcessSubmissionAsync(StudentSubmissionDto request)
        {
            var rubric = await _rubricRepo.GetByIdAsync(request.TestId);
            if (rubric == null) throw new Exception("Không tìm thấy bộ đề thi trong hệ thống.");

            var allStudents = await _studentRepo.GetAllAsync();
            var student = allStudents.FirstOrDefault(s => s.StudentCode.Trim().ToLower() == request.StudentCode.Trim().ToLower());
            string exactStudentName = student != null ? student.FullName : "Khách vãng lai";

            using var imageStream = request.ImageFile.OpenReadStream();
            var studentAnswerText = await _ocrService.ExtractTextFromImageAsync(imageStream);
            if (string.IsNullOrWhiteSpace(studentAnswerText)) throw new Exception("Máy quét không nhận diện được chữ từ ảnh.");

            string rubricJson = JsonSerializer.Serialize(rubric);
            var finalResult = await _aiGradingService.GradeAnswerAsync(studentAnswerText, rubricJson, "", request.TestId ?? "");
            var imageUrl = await _imageUploadService.UploadImageAsync(request.ImageFile);

            var studentResult = new StudentResult
            {
                TestId = request.TestId,
                CreatedBy = rubric.CreatedBy,
                StudentCode = request.StudentCode,
                StudentName = exactStudentName,
                PaperImageUrl = imageUrl,
                TotalScore = finalResult.TotalScore,
                IsGraded = true,
                GradedAt = DateTime.UtcNow,
                GradingDetails = finalResult.Details.Select(d => new GradingDetail
                {
                    QuestionNumber = d.QuestionNumber,
                    RecognizedText = d.RecognizedText,
                    AwardedScore = d.AwardedScore,
                    AIFeedback = d.AIFeedback,
                    FinalScore = d.AwardedScore,
                    TeacherCorrection = ""
                }).ToList()
            };

            await _studentResultRepo.CreateAsync(studentResult);
            await _notificationService.NotifyGradingCompletedAsync(studentResult.Id, rubric.CreatedBy);
            finalResult.Id = studentResult.Id;
            return finalResult;
        }

        public async Task<AIGradingResult> ProcessOmrSubmissionAsync(StudentSubmissionDto request)
        {
            var rubric = await _rubricRepo.GetByIdAsync(request.TestId);
            if (rubric == null) throw new Exception("Không tìm thấy bộ đề thi trong hệ thống.");

            var allStudents = await _studentRepo.GetAllAsync();
            var student = allStudents.FirstOrDefault(s => s.StudentCode.Trim().ToLower() == request.StudentCode.Trim().ToLower());
            string exactStudentName = student != null ? student.FullName : "Khách vãng lai";

            var studentAnswers = await _omrScannerService.ScanBubbleSheetAsync(request.ImageFile);

            double totalScore = 0;
            var gradingDetails = new List<GradingDetailDto>();

            var multipleChoiceQuestions = rubric.Questions
                .Where(q => q.QuestionType == "MultipleChoice")
                .OrderBy(q => q.Order)
                .ToList();

            for (int i = 0; i < multipleChoiceQuestions.Count; i++)
            {
                var question = multipleChoiceQuestions[i];
                string studentAns = (i < studentAnswers.Count) ? studentAnswers[i] : "N/A";
                bool isCorrect = string.Equals(studentAns, question.CorrectAnswer, StringComparison.OrdinalIgnoreCase);
                double scoreForQuestion = isCorrect ? question.MaxScore : 0;
                totalScore += scoreForQuestion;

                gradingDetails.Add(new GradingDetailDto
                {
                    QuestionNumber = question.Order,
                    RecognizedText = studentAns,
                    AwardedScore = scoreForQuestion,
                    AIFeedback = isCorrect
                        ? $"Chính xác. Đáp án chuẩn: {question.CorrectAnswer}."
                        : $"Sai. Đáp án chuẩn là: {question.CorrectAnswer}."
                });
            }

            var finalResult = new AIGradingResult
            {
                TotalScore = totalScore,
                OverallFeedback = $"Đã chấm xong phần trắc nghiệm. Đạt {totalScore} điểm.",
                Details = gradingDetails
            };

            var imageUrl = await _imageUploadService.UploadImageAsync(request.ImageFile);

            var studentResult = new StudentResult
            {
                TestId = request.TestId,
                CreatedBy = rubric.CreatedBy,
                StudentCode = request.StudentCode,
                StudentName = exactStudentName,
                PaperImageUrl = imageUrl,
                TotalScore = finalResult.TotalScore,
                IsGraded = true,
                GradedAt = DateTime.UtcNow,
                GradingDetails = gradingDetails.Select(d => new GradingDetail
                {
                    QuestionNumber = d.QuestionNumber,
                    RecognizedText = d.RecognizedText,
                    AwardedScore = d.AwardedScore,
                    AIFeedback = d.AIFeedback,
                    FinalScore = d.AwardedScore,
                    TeacherCorrection = "",
                    IsTeacherModified = false
                }).ToList()
            };

            await _studentResultRepo.CreateAsync(studentResult);
            await _notificationService.NotifyGradingCompletedAsync(studentResult.Id, rubric.CreatedBy);
            finalResult.Id = studentResult.Id;
            return finalResult;
        }

        public async Task<AIGradingResult> ProcessAiSubmissionAsync(StudentSubmissionDto request)
        {
            var rubric = await _rubricRepo.GetByIdAsync(request.TestId);
            if (rubric == null) throw new Exception("Không tìm thấy bộ đề thi trong hệ thống.");

            var allStudents = await _studentRepo.GetAllAsync();
            var student = allStudents.FirstOrDefault(s => s.StudentCode.Trim().ToLower() == request.StudentCode.Trim().ToLower());
            string exactStudentName = student != null ? student.FullName : "Khách vãng lai";
            string extension = Path.GetExtension(request.ImageFile.FileName).ToLower();

            string contentHash;
            using (var stream = request.ImageFile.OpenReadStream())
            {
                contentHash = GenerateHashFromStream(stream) + "_" + request.TestId;
            }

            var (cachedData, _) = await _studentResultRepo.GetPagedAsync(1, 1,
                 r => r.ContentHash == contentHash
                      && !string.IsNullOrEmpty(r.PaperImageUrl)
                      && !r.PaperImageUrl.Contains("(Đang chờ")
                      && !r.PaperImageUrl.Contains("(Lỗi")
                      && r.GradingDetails != null
                      && r.GradingDetails.Any());

            var cachedResult = cachedData.FirstOrDefault();

            string extractedText = "";
            string fileUrl = "";

            try
            {
                fileUrl = await _imageUploadService.UploadImageAsync(request.ImageFile);
            }
            catch
            {
                // Ignore Cloudinary rejection for Word/TXT files
            }

            if (string.IsNullOrWhiteSpace(fileUrl))
            {
                fileUrl = $"📄 File Tài Liệu ({extension.Replace(".", "").ToUpper()})";
            }

            if (extension == ".doc" || extension == ".docx")
            {
                extractedText = ExtractTextFromWord(request.ImageFile);
            }
            else if (extension == ".txt")
            {
                using var textStream = request.ImageFile.OpenReadStream();
                using var reader = new StreamReader(textStream);
                extractedText = await reader.ReadToEndAsync();
            }

            if (cachedResult != null)
            {
                string finalCode = request.StudentCode;
                string finalName = exactStudentName;

                if (request.StudentCode == "AUTO" || string.IsNullOrEmpty(request.StudentCode))
                {
                    finalCode = cachedResult.StudentCode;
                    finalName = cachedResult.StudentName;
                }

                var instantResult = new StudentResult
                {
                    TestId = request.TestId,
                    CreatedBy = rubric.CreatedBy,
                    StudentCode = finalCode,
                    StudentName = finalName,
                    PaperImageUrl = fileUrl,
                    TotalScore = cachedResult.TotalScore,
                    IsGraded = true,
                    GradedAt = DateTime.UtcNow,
                    GradingDetails = cachedResult.GradingDetails,
                    ContentHash = contentHash
                };

                await _studentResultRepo.CreateAsync(instantResult);
                await _notificationService.NotifyGradingCompletedAsync(instantResult.Id, rubric.CreatedBy);

                return new AIGradingResult
                {
                    Id = instantResult.Id,
                    TotalScore = cachedResult.TotalScore,
                    OverallFeedback = $"⚡ Lấy từ bộ nhớ đệm (Đã từng chấm bài này). Điểm: {cachedResult.TotalScore}đ",
                    Details = cachedResult.GradingDetails.Select(d => new GradingDetailDto
                    {
                        QuestionNumber = d.QuestionNumber,
                        RecognizedText = d.RecognizedText,
                        AwardedScore = d.AwardedScore,
                        AIFeedback = d.AIFeedback
                    }).ToList()
                };
            }

            var studentResult = new StudentResult
            {
                TestId = request.TestId,
                CreatedBy = rubric.CreatedBy,
                StudentCode = request.StudentCode,
                StudentName = (exactStudentName != "Khách vãng lai") ? exactStudentName : "Khách vãng lai",
                PaperImageUrl = fileUrl + " (Đang chờ AI chấm...)",
                TotalScore = 0,
                IsGraded = false,
                GradedAt = DateTime.UtcNow,
                GradingDetails = new List<GradingDetail>(),
                ContentHash = contentHash
            };

            await _studentResultRepo.CreateAsync(studentResult);

            string rubricJson = JsonSerializer.Serialize(rubric);

            await _taskQueue.QueueBackgroundWorkItemAsync(new GradingTaskPayload
            {
                ResultId = studentResult.Id,
                ExtractedText = extractedText,
                ImageUrl = fileUrl,
                RubricJson = rubricJson,
                StudentCode = studentResult.StudentCode,
                StudentName = studentResult.StudentName
            });

            await _notificationService.NotifyQueueUpdateAsync(_taskQueue.GetPendingCount());

            return new AIGradingResult
            {
                Id = studentResult.Id,
                TotalScore = 0,
                OverallFeedback = "Đã đưa vào hàng đợi chờ AI phân tích. Vui lòng kiểm tra Lịch sử chấm bài sau ít phút.",
                Details = new List<GradingDetailDto>()
            };
        }

        public async Task<AIGradingResult> ProcessOnlineSubmissionAsync(OnlineSubmissionDto request)
        {
            var rubric = await _rubricRepo.GetByIdAsync(request.TestId);
            if (rubric == null) throw new InvalidOperationException("Không tìm thấy bộ đề thi trong hệ thống.");

            var now = DateTime.UtcNow;
            if (rubric.StartDate.HasValue && now < rubric.StartDate.Value)
                throw new InvalidOperationException("Bài thi chưa đến thời gian mở.");
            if (rubric.EndDate.HasValue && now > rubric.EndDate.Value)
                throw new InvalidOperationException("Bài thi đã hết hạn nộp.");

            if (rubric.MaxAttempts.HasValue && rubric.MaxAttempts.Value > 0 && !string.IsNullOrWhiteSpace(request.StudentCode))
            {
                var existingAttempts = await _studentResultRepo.FindAsync(r =>
                    r.TestId == request.TestId &&
                    r.StudentCode != null &&
                    r.StudentCode.ToLower() == request.StudentCode.Trim().ToLower());

                if (existingAttempts.Count() >= rubric.MaxAttempts.Value)
                    throw new InvalidOperationException($"Bạn đã vượt quá số lượt làm bài tối đa ({rubric.MaxAttempts.Value} lần).");
            }

            var allStudents = await _studentRepo.GetAllAsync();
            var student = allStudents.FirstOrDefault(s => s.StudentCode.Trim().ToLower() == request.StudentCode.Trim().ToLower());
            string exactStudentName = student != null ? student.FullName : request.StudentCode;

            double totalScore = 0;
            var gradingDetails = new List<GradingDetailDto>();
            var essayQuestions = new List<QuestionItem>();
            var essayAnswerLines = new List<string>();
            bool needsManualReview = false;

            if (request.Answers != null)
            {
                foreach (var question in rubric.Questions.OrderBy(q => q.Order))
                {
                    string studentAns = request.Answers.ContainsKey(question.Order)
                        ? (request.Answers[question.Order] ?? "")
                        : "";

                    if (string.Equals(question.QuestionType, "Essay", StringComparison.OrdinalIgnoreCase))
                    {
                        if (string.IsNullOrWhiteSpace(studentAns))
                        {
                            gradingDetails.Add(new GradingDetailDto
                            {
                                QuestionNumber = question.Order,
                                RecognizedText = "",
                                AwardedScore = 0,
                                AIFeedback = "Học sinh không trả lời câu tự luận này."
                            });
                        }
                        else
                        {
                            essayQuestions.Add(question);
                            essayAnswerLines.Add($"Câu {question.Order}: {studentAns}");
                        }
                    }
                    else
                    {
                        bool isCorrect = string.Equals(studentAns.Trim(), question.CorrectAnswer.Trim(), StringComparison.OrdinalIgnoreCase);
                        double scoreForQuestion = isCorrect ? question.MaxScore : 0;
                        totalScore += scoreForQuestion;

                        gradingDetails.Add(new GradingDetailDto
                        {
                            QuestionNumber = question.Order,
                            RecognizedText = studentAns,
                            AwardedScore = scoreForQuestion,
                            AIFeedback = isCorrect
                                ? $"Chính xác. Đáp án chuẩn: {question.CorrectAnswer}."
                                : $"Sai. Đáp án chuẩn là: {question.CorrectAnswer}."
                        });
                    }
                }
            }

            if (essayQuestions.Any())
            {
                try
                {
                    var essayRubric = new Rubric
                    {
                        Id = rubric.Id,
                        Title = rubric.Title,
                        ExamType = rubric.ExamType,
                        Questions = essayQuestions
                    };
                    var aiEssayResult = await _aiGradingService.GradeAnswerAsync(
                        string.Join("\n", essayAnswerLines),
                        JsonSerializer.Serialize(essayRubric),
                        "",
                        rubric.Id);

                    foreach (var q in essayQuestions)
                    {
                        var matched = aiEssayResult.Details?.FirstOrDefault(d => d.QuestionNumber == q.Order);
                        double awarded = Math.Min(q.MaxScore, Math.Max(0, matched?.AwardedScore ?? 0));
                        totalScore += awarded;

                        gradingDetails.Add(new GradingDetailDto
                        {
                            QuestionNumber = q.Order,
                            RecognizedText = request.Answers![q.Order],
                            AwardedScore = awarded,
                            AIFeedback = matched?.AIFeedback ?? "AI đã chấm câu tự luận."
                        });
                    }
                }
                catch
                {
                    needsManualReview = true;
                    foreach (var q in essayQuestions)
                    {
                        gradingDetails.Add(new GradingDetailDto
                        {
                            QuestionNumber = q.Order,
                            RecognizedText = request.Answers![q.Order],
                            AwardedScore = 0,
                            AIFeedback = "Chờ giáo viên chấm thủ công (AI tạm bận)."
                        });
                    }
                }
            }

            gradingDetails = gradingDetails.OrderBy(d => d.QuestionNumber).ToList();

            var finalResult = new AIGradingResult
            {
                TotalScore = Math.Round(totalScore, 2),
                OverallFeedback = needsManualReview
                    ? $"Đã ghi nhận bài thi trực tuyến ({Math.Round(totalScore, 2)} điểm trắc nghiệm, phần tự luận chờ giáo viên duyệt)."
                    : $"Đã chấm xong bài thi trực tuyến. Đạt {Math.Round(totalScore, 2)} điểm.",
                Details = gradingDetails
            };

            var studentResult = new StudentResult
            {
                TestId = request.TestId,
                CreatedBy = rubric.CreatedBy,
                StudentCode = request.StudentCode,
                StudentName = exactStudentName,
                PaperImageUrl = "💻 Thi Trực Tuyến (Online Exam)",
                TotalScore = finalResult.TotalScore,
                IsGraded = !needsManualReview,
                NeedsManualReview = needsManualReview,
                GradedAt = DateTime.UtcNow,
                GradingDetails = gradingDetails.Select(d => new GradingDetail
                {
                    QuestionNumber = d.QuestionNumber,
                    RecognizedText = d.RecognizedText,
                    AwardedScore = d.AwardedScore,
                    AIFeedback = d.AIFeedback,
                    FinalScore = d.AwardedScore,
                    TeacherCorrection = "",
                    IsTeacherModified = false
                }).ToList()
            };

            await _studentResultRepo.CreateAsync(studentResult);
            await _notificationService.NotifyGradingCompletedAsync(studentResult.Id, rubric.CreatedBy);
            finalResult.Id = studentResult.Id;

            return finalResult;
        }

        private string ExtractTextFromWord(Microsoft.AspNetCore.Http.IFormFile file)
        {
            try
            {
                using var memoryStream = new MemoryStream();
                file.CopyTo(memoryStream);
                memoryStream.Position = 0;

                using var wordDocument = WordprocessingDocument.Open(memoryStream, false);
                var body = wordDocument.MainDocumentPart?.Document.Body;
                if (body == null) return string.Empty;

                var sb = new StringBuilder();
                foreach (var paragraph in body.Descendants<DocumentFormat.OpenXml.Wordprocessing.Paragraph>())
                {
                    if (!string.IsNullOrWhiteSpace(paragraph.InnerText))
                    {
                        sb.AppendLine(paragraph.InnerText);
                    }
                }
                return sb.ToString();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[LỖI] Không thể đọc file Word: {ex.Message}");
                return string.Empty;
            }
        }
    }
}
