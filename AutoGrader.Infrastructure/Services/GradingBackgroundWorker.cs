using AutoGrader.Application.DTOs;
using AutoGrader.Application.Interfaces;
using AutoGrader.Domain.Entities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace AutoGrader.Infrastructure.Services
{
    public class GradingBackgroundWorker : BackgroundService
    {
        private readonly IServiceProvider _serviceProvider;
        private readonly ILogger<GradingBackgroundWorker> _logger;
        private readonly string _queueName = "AIGradingQueue";
        private const int MaxRetries = 2;

        public GradingBackgroundWorker(IServiceProvider serviceProvider, ILogger<GradingBackgroundWorker> logger)
        {
            _serviceProvider = serviceProvider;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("🚀 Trạm công nhân AI (RabbitMQ v7.x) đã khởi động...");

            string rabbitMqUrl = Environment.GetEnvironmentVariable("RABBITMQ_URL") ?? "amqp://localhost:5672";
            var factory = new ConnectionFactory { Uri = new Uri(rabbitMqUrl) };

            var connection = await factory.CreateConnectionAsync(stoppingToken);
            var channel = await connection.CreateChannelAsync(cancellationToken: stoppingToken);

            await channel.QueueDeclareAsync(queue: _queueName, durable: true, exclusive: false, autoDelete: false, arguments: null, cancellationToken: stoppingToken);
            await channel.BasicQosAsync(prefetchSize: 0, prefetchCount: 1, global: false, cancellationToken: stoppingToken);

            var consumer = new AsyncEventingBasicConsumer(channel);

            consumer.ReceivedAsync += async (model, ea) =>
            {
                var body = ea.Body.ToArray();
                var message = Encoding.UTF8.GetString(body);
                GradingTaskPayload? workItem = null;

                try
                {
                    workItem = JsonSerializer.Deserialize<GradingTaskPayload>(message);
                    if (workItem == null)
                    {
                        await channel.BasicAckAsync(deliveryTag: ea.DeliveryTag, multiple: false);
                        return;
                    }

                    _logger.LogInformation($"[RABBITMQ WORKER] Đã rút bài {workItem.ResultId} khỏi hàng đợi. Bắt đầu xử lý...");
                    await ProcessGradingJobAsync(workItem, channel, stoppingToken);

                    await channel.BasicAckAsync(deliveryTag: ea.DeliveryTag, multiple: false);
                    _logger.LogInformation($"[RABBITMQ WORKER] Đã gửi ACK cho bài {workItem.ResultId}. Hoàn thành!");
                }
                catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested)
                {
                    _logger.LogWarning($"[RABBITMQ WORKER] Tác vụ {workItem?.ResultId} đã bị giáo viên hủy.");
                    if (workItem != null)
                    {
                        await MarkResultStatusAsync(workItem.ResultId, "(Đã hủy chấm bài)");
                    }
                    await channel.BasicAckAsync(deliveryTag: ea.DeliveryTag, multiple: false);
                }
                catch (Exception ex)
                {
                    int retryCount = 0;
                    if (ea.BasicProperties?.Headers != null &&
                        ea.BasicProperties.Headers.TryGetValue("x-retry-count", out var rawRetry) &&
                        rawRetry is int count)
                    {
                        retryCount = count;
                    }

                    if (retryCount < MaxRetries)
                    {
                        _logger.LogError(ex, $"[RABBITMQ WORKER] Lỗi chấm bài {workItem?.ResultId} (lần {retryCount + 1}/{MaxRetries}). Đẩy lại queue.");
                        var props = new BasicProperties
                        {
                            Persistent = true,
                            Headers = new Dictionary<string, object?> { ["x-retry-count"] = retryCount + 1 }
                        };
                        await channel.BasicPublishAsync(exchange: "", routingKey: _queueName, mandatory: false, basicProperties: props, body: ea.Body);
                        await channel.BasicAckAsync(deliveryTag: ea.DeliveryTag, multiple: false);
                    }
                    else
                    {
                        _logger.LogError(ex, $"[RABBITMQ WORKER] Bài {workItem?.ResultId} thất bại sau {MaxRetries} lần thử. Dừng retry.");
                        if (workItem != null)
                        {
                            await MarkResultStatusAsync(workItem.ResultId, $"(Lỗi AI chấm bài: {ex.Message})");
                        }
                        await channel.BasicNackAsync(deliveryTag: ea.DeliveryTag, multiple: false, requeue: false);
                    }
                }
            };

            await channel.BasicConsumeAsync(queue: _queueName, autoAck: false, consumer: consumer, cancellationToken: stoppingToken);

            while (!stoppingToken.IsCancellationRequested)
            {
                await Task.Delay(1000, stoppingToken);
            }

            await channel.CloseAsync();
            await connection.CloseAsync();
        }

        private async Task MarkResultStatusAsync(string resultId, string statusSuffix)
        {
            try
            {
                using var scope = _serviceProvider.CreateScope();
                var resultRepo = scope.ServiceProvider.GetRequiredService<IRepository<StudentResult>>();
                var cancelManager = scope.ServiceProvider.GetRequiredService<ITaskCancellationManager>();
                var notifier = scope.ServiceProvider.GetRequiredService<IGradingNotificationService>();

                cancelManager.RemoveTask(resultId);
                var studentResult = await resultRepo.GetByIdAsync(resultId);
                if (studentResult != null)
                {
                    studentResult.PaperImageUrl = studentResult.PaperImageUrl
                        .Replace("(Đang chờ AI chấm...)", statusSuffix)
                        .Trim();
                    studentResult.IsGraded = false;
                    await resultRepo.UpdateAsync(resultId, studentResult);
                    await notifier.NotifyGradingCompletedAsync(studentResult.Id, studentResult.CreatedBy);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, $"Không thể cập nhật trạng thái lỗi cho bài {resultId}");
            }
        }

        private async Task ProcessGradingJobAsync(GradingTaskPayload workItem, IChannel channel, CancellationToken stoppingToken)
        {
            using var scope = _serviceProvider.CreateScope();
            var aiGradingService = scope.ServiceProvider.GetRequiredService<IAIGradingService>();
            var resultRepo = scope.ServiceProvider.GetRequiredService<IRepository<StudentResult>>();
            var studentRepo = scope.ServiceProvider.GetRequiredService<IRepository<Student>>();
            var rubricService = scope.ServiceProvider.GetRequiredService<IRubricService>();
            var cancelManager = scope.ServiceProvider.GetRequiredService<ITaskCancellationManager>();
            var notifier = scope.ServiceProvider.GetRequiredService<IGradingNotificationService>();
            var httpClientFactory = scope.ServiceProvider.GetRequiredService<IHttpClientFactory>();
            var ocrService = scope.ServiceProvider.GetRequiredService<IOcrService>();

            var queueInfo = await channel.QueueDeclarePassiveAsync(_queueName, stoppingToken);
            await notifier.NotifyQueueUpdateAsync((int)queueInfo.MessageCount);

            var jobToken = cancelManager.AddTask(workItem.ResultId);
            using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken, jobToken);

            try
            {
                string textForAI = workItem.ExtractedText;

                if (string.IsNullOrWhiteSpace(textForAI) && !string.IsNullOrWhiteSpace(workItem.ImageUrl))
                {
                    var client = httpClientFactory.CreateClient();
                    using var imageStream = await client.GetStreamAsync(workItem.ImageUrl, linkedCts.Token);
                    textForAI = await ocrService.ExtractTextFromImageAsync(imageStream);

                    if (string.IsNullOrWhiteSpace(textForAI)) throw new Exception("OCR không đọc được chữ nào!");
                }

                var studentResult = await resultRepo.GetByIdAsync(workItem.ResultId);
                string rubricId = studentResult?.TestId ?? string.Empty;

                var aiResult = await aiGradingService.GradeAnswerAsync(
                    textForAI,
                    workItem.RubricJson,
                    workItem.ImageUrl ?? "",
                    rubricId,
                    linkedCts.Token);

                if (studentResult != null)
                {
                    studentResult.TotalScore = aiResult.TotalScore;
                    studentResult.IsGraded = true;
                    studentResult.GradedAt = DateTime.UtcNow;
                    studentResult.PaperImageUrl = studentResult.PaperImageUrl.Replace("(Đang chờ AI chấm...)", "").Trim();

                    if (!string.IsNullOrWhiteSpace(aiResult.StudentCode)) studentResult.StudentCode = aiResult.StudentCode.Trim();

                    bool isAutoMode = workItem.StudentCode == "AUTO" || string.IsNullOrWhiteSpace(workItem.StudentCode);

                    if (!isAutoMode)
                    {
                        studentResult.StudentCode = workItem.StudentCode;
                        studentResult.StudentName = workItem.StudentName;
                    }
                    else
                    {
                        if (!string.IsNullOrWhiteSpace(aiResult.StudentCode))
                        {
                            studentResult.StudentCode = aiResult.StudentCode.Trim();
                            var allStudents = await studentRepo.GetAllAsync();
                            var foundStudent = allStudents.FirstOrDefault(s => s.StudentCode.Trim().ToLower() == studentResult.StudentCode.ToLower());
                            if (foundStudent != null) studentResult.StudentName = foundStudent.FullName;
                            else studentResult.StudentName = !string.IsNullOrWhiteSpace(aiResult.StudentName) ? aiResult.StudentName.Trim() : studentResult.StudentCode;
                        }
                        else if (!string.IsNullOrWhiteSpace(aiResult.StudentName)) studentResult.StudentName = aiResult.StudentName.Trim();
                        else studentResult.StudentName = "Khách vãng lai";
                    }

                    studentResult.GradingDetails = aiResult.Details.Select(d => new GradingDetail
                    {
                        QuestionNumber = d.QuestionNumber,
                        RecognizedText = d.RecognizedText,
                        AwardedScore = d.AwardedScore,
                        AIFeedback = d.AIFeedback,
                        FinalScore = d.AwardedScore,
                        TeacherCorrection = "",
                        IsTeacherModified = false
                    }).ToList();

                    await resultRepo.UpdateAsync(workItem.ResultId, studentResult);
                    await SyncScoreToStudentDashboardAsync(studentResult, studentRepo, rubricService);

                    await notifier.NotifyGradingCompletedAsync(studentResult.Id, studentResult.CreatedBy);
                }
            }
            finally
            {
                cancelManager.RemoveTask(workItem.ResultId);
                var afterQueueInfo = await channel.QueueDeclarePassiveAsync(_queueName, stoppingToken);
                await notifier.NotifyQueueUpdateAsync((int)afterQueueInfo.MessageCount);
            }
        }

        private async Task SyncScoreToStudentDashboardAsync(StudentResult studentResult, IRepository<Student> studentRepo, IRubricService rubricService)
        {
            if (string.IsNullOrEmpty(studentResult.StudentCode)) return;
            var allStudents = await studentRepo.GetAllAsync();
            var student = allStudents.FirstOrDefault(s => s.StudentCode.Trim().ToLower() == studentResult.StudentCode.Trim().ToLower());

            if (student != null)
            {
                if (student.ExtraAttributes == null) student.ExtraAttributes = new Dictionary<string, object>();

                string targetColumn = "Điểm Thi";
                if (!string.IsNullOrEmpty(studentResult.TestId))
                {
                    var rubric = await rubricService.GetRubricByIdAsync(studentResult.TestId);
                    if (rubric != null)
                    {
                        var titleLower = rubric.Title.ToLower();
                        var examTypeLower = (rubric.ExamType ?? string.Empty).ToLower();
                        if (titleLower.Contains("15p") || titleLower.Contains("15 phút") || examTypeLower.Contains("15")) targetColumn = "Điểm 15p";
                        else if (titleLower.Contains("45p") || titleLower.Contains("45 phút") || titleLower.Contains("giữa kỳ") || examTypeLower.Contains("45")) targetColumn = "Điểm 45p";
                        else if (titleLower.Contains("thường xuyên") || titleLower.Contains("tx") || examTypeLower.Contains("thường xuyên")) targetColumn = "Điểm TX";
                    }
                }
                student.ExtraAttributes[targetColumn] = studentResult.TotalScore;
                await studentRepo.UpdateAsync(student.Id, student);
            }
        }
    }
}
