namespace OneNovaLab.Domain.Common;

/// <summary>
/// 实体基类。主键为 UUID v7（时间有序、索引友好、不暴露业务规模），
/// 由应用层生成而非数据库默认值（技术实施方案 §6.1）。
/// </summary>
public abstract class Entity
{
    public Guid Id { get; protected set; } = Guid.CreateVersion7();
}

/// <summary>创建/更新审计列。由 <c>AppDbContext.SaveChanges</c> 统一维护。</summary>
public interface IAuditable
{
    DateTimeOffset CreatedAt { get; set; }

    DateTimeOffset UpdatedAt { get; set; }

    Guid? CreatedBy { get; set; }

    Guid? UpdatedBy { get; set; }
}

/// <summary>软删除。查询时由全局过滤器排除。</summary>
public interface ISoftDeletable
{
    DateTimeOffset? DeletedAt { get; set; }
}
