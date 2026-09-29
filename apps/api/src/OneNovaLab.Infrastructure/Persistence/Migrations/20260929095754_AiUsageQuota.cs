using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OneNovaLab.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AiUsageQuota : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ai_quota_usage",
                schema: "ops",
                columns: table => new
                {
                    day = table.Column<DateOnly>(type: "date", nullable: false),
                    scope = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    fingerprint = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    count = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ai_quota_usage", x => new { x.day, x.scope, x.fingerprint });
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ai_quota_usage",
                schema: "ops");
        }
    }
}
