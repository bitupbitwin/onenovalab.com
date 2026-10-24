using System.Text.Json;
using OneNovaLab.Infrastructure.Learn;

namespace OneNovaLab.UnitTests.Learn;

public class LearnProgressRulesTests
{
    private static JsonElement Json(string text) => JsonDocument.Parse(text).RootElement;

    [Theory]
    [InlineData("dopa-drill", true)]
    [InlineData("baihuapu", true)]
    [InlineData("Dopa", false)]
    [InlineData("../etc", false)]
    [InlineData("a--b", false)]
    [InlineData("", false)]
    public void SlugMustBeLowercaseKebab(string slug, bool valid) =>
        Assert.Equal(valid, LearnProgressRules.IsValidSlug(slug));

    [Fact]
    public void SlugLongerThanColumnIsRejected() =>
        Assert.False(LearnProgressRules.IsValidSlug(new string('a', 41)));

    [Fact]
    public void AcceptsStringValuesAndSortsKeys()
    {
        var json = LearnProgressRules.Normalize(Json("""{"dopa-drill:v1":"{\"a\":1}","dopa-drill-lang":"zh"}"""));
        Assert.NotNull(json);
        var back = Json(json!).EnumerateObject().ToList();
        Assert.Equal(["dopa-drill-lang", "dopa-drill:v1"], back.Select(p => p.Name));
        Assert.Equal("{\"a\":1}", back[1].Value.GetString());
    }

    [Theory]
    [InlineData("""[]""")]
    [InlineData("""{"k":1}""")]
    [InlineData("""{"k":null}""")]
    [InlineData("""{"bad key":"x"}""")]
    [InlineData("""{"k":{"nested":"x"}}""")]
    public void RejectsAnythingButAFlatObjectOfStrings(string text) =>
        Assert.Null(LearnProgressRules.Normalize(Json(text)));

    [Fact]
    public void RejectsTooManyKeys()
    {
        var keys = string.Join(",", Enumerable.Range(0, LearnProgressRules.MaxKeys + 1).Select(i => $"\"k{i}\":\"v\""));
        Assert.Null(LearnProgressRules.Normalize(Json("{" + keys + "}")));
    }

    [Fact]
    public void RejectsOversizedData()
    {
        var big = new string('x', LearnProgressRules.MaxBytes);
        Assert.Null(LearnProgressRules.Normalize(Json($$"""{"k":"{{big}}"}""")));
    }

    [Fact]
    public void ModifiedAtCannotRunFarAheadOfServerClock()
    {
        var now = new DateTimeOffset(2026, 10, 24, 12, 0, 0, TimeSpan.Zero);
        Assert.True(LearnProgressRules.IsAcceptableModifiedAt(now.AddMinutes(4), now));
        Assert.False(LearnProgressRules.IsAcceptableModifiedAt(now.AddMinutes(6), now));
        Assert.False(LearnProgressRules.IsAcceptableModifiedAt(new DateTimeOffset(2020, 1, 1, 0, 0, 0, TimeSpan.Zero), now));
    }
}
