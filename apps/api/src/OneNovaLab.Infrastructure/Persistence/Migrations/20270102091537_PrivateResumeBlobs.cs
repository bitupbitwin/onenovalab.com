using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OneNovaLab.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PrivateResumeBlobs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "resume_blobs",
                schema: "content",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    ciphertext = table.Column<byte[]>(type: "bytea", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_resume_blobs", x => x.id);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "resume_blobs",
                schema: "content");
        }
    }
}
