namespace OneNovaLab.Domain.Modules.Stock;
public sealed class StockJob
{
    public Guid Id { get; set; }
    public string OwnerId { get; set; } = "owner";
    public Guid RequestId { get; set; }
    public string Method { get; set; } = "";
    public string Ticker { get; set; } = "";
    public DateOnly RequestedDate { get; set; }
    public string Status { get; set; } = "queued";
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? StartedAt { get; set; }
    public DateTimeOffset? FinishedAt { get; set; }
    public DateTimeOffset? LeaseUntil { get; set; }
    public Guid? LeaseToken { get; set; }
    public string? ErrorCode { get; set; }
    public string? Report { get; set; }
}
public sealed class StockWorkerState
{
    public int Id { get; set; } = 1;
    public DateTimeOffset LastSeen { get; set; }
    public string Methods { get; set; } = "";
    public bool CapacityAvailable { get; set; }
}
