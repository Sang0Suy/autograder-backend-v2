using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;
using System;

namespace AutoGrader.Domain.Entities
{
    [BsonIgnoreExtraElements]
    public class SubmissionSession
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        public string Id { get; set; } = string.Empty;

        public string ClassName { get; set; } = string.Empty;
        public bool IsOpen { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? AllowedRubricId { get; set; }
        public string GradingMode { get; set; } = "ai";
        public string OpenedBy { get; set; } = string.Empty;
        public DateTime OpenedAt { get; set; } = DateTime.UtcNow;
        public DateTime? ExpiresAt { get; set; }
    }
}
