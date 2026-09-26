using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OneNovaLab.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class StockAnalysisQueue : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "stock_jobs",
                schema: "ops",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    method = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ticker = table.Column<string>(type: "character varying(6)", maxLength: 6, nullable: false),
                    requested_date = table.Column<DateOnly>(type: "date", nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    started_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    finished_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    lease_until = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    lease_token = table.Column<Guid>(type: "uuid", nullable: true),
                    error_code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    report = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_stock_jobs", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "stock_worker_state",
                schema: "ops",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false),
                    last_seen = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    methods = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    capacity_available = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_stock_worker_state", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_stock_jobs_owner_id_request_id",
                schema: "ops",
                table: "stock_jobs",
                columns: new[] { "owner_id", "request_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_stock_jobs_status_created_at",
                schema: "ops",
                table: "stock_jobs",
                columns: new[] { "status", "created_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "stock_jobs",
                schema: "ops");

            migrationBuilder.DropTable(
                name: "stock_worker_state",
                schema: "ops");
        }
    }
}
