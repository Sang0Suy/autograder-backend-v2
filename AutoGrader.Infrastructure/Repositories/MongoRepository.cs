using System; // Bắt buộc phải có dòng này cho Func
using System.Collections.Generic;
using System.Linq.Expressions;
using System.Threading.Tasks;
using AutoGrader.Application.Interfaces;
using AutoGrader.Infrastructure.Data;
using Microsoft.Extensions.Options;
using MongoDB.Driver;

namespace AutoGrader.Infrastructure.Repositories
{
    public class MongoRepository<T> : IRepository<T> where T : class
    {
        private readonly IMongoCollection<T> _collection;

        // 🔥 Giữ 1 kết nối MongoClient duy nhất trên RAM, không phải tra cứu lại DNS mỗi lần gọi API
        private static IMongoClient? _sharedClient;
        private static readonly object _lock = new object();

        public MongoRepository(IOptions<MongoDbSettings> mongoDbSettings)
        {
            if (_sharedClient == null)
            {
                lock (_lock)
                {
                    if (_sharedClient == null)
                    {
                        var settings = MongoClientSettings.FromConnectionString(mongoDbSettings.Value.ConnectionString);
                        settings.ConnectTimeout = TimeSpan.FromSeconds(30);
                        settings.ServerSelectionTimeout = TimeSpan.FromSeconds(30);
                        _sharedClient = new MongoClient(settings);
                    }
                }
            }

            var mongoDatabase = _sharedClient.GetDatabase(mongoDbSettings.Value.DatabaseName);
            _collection = mongoDatabase.GetCollection<T>(typeof(T).Name + "s"); // Giữ nguyên tên collection hiện tại của bạn ở dòng 21
        }

        public async Task<IEnumerable<T>> GetAllAsync()
        {
            return await _collection.Find(_ => true).ToListAsync();
        }

        public async Task<T> GetByIdAsync(string id)
        {
            var filter = Builders<T>.Filter.Eq("Id", id);
            return await _collection.Find(filter).FirstOrDefaultAsync();
        }

        public async Task CreateAsync(T entity) =>
            await _collection.InsertOneAsync(entity);

        public async Task UpdateAsync(string id, T entity)
        {
            var filter = Builders<T>.Filter.Eq("Id", id);
            await _collection.ReplaceOneAsync(filter, entity);
        }

        public async Task DeleteAsync(string id)
        {
            var filter = Builders<T>.Filter.Eq("Id", id);
            await _collection.DeleteOneAsync(filter);
        }

        public async Task<(IEnumerable<T> Data, long TotalCount)> GetPagedAsync(int page, int pageSize, Expression<Func<T, bool>> filter = null)
        {
            var filterDefinition = filter != null ? Builders<T>.Filter.Where(filter) : Builders<T>.Filter.Empty;
            var totalCount = await _collection.CountDocumentsAsync(filterDefinition);
            var data = await _collection.Find(filterDefinition)
                                        .Skip((page - 1) * pageSize)
                                        .Limit(pageSize)
                                        .ToListAsync();

            return (data, totalCount);
        }

        public async Task<IEnumerable<T>> FindAsync(Expression<Func<T, bool>> predicate)
        {
            return await _collection.Find(predicate).ToListAsync();
        }
    }
}