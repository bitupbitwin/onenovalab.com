import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { csvToJson, csvToRows, extractPdf, jsonToCsv, mergePdf, parsePageRanges } from "./files";
describe("OmniTools adapted file handling", () => {
  it("extracts only valid, bounded page ranges, preserving requested order", () => {
    expect(parsePageRanges("3,1-2,2", 4)).toEqual([2, 0, 1]);
    for (const range of ["0", "1foo", "3-1", "1-999999999", "-1", "1,"])
      expect(() => parsePageRanges(range, 4)).toThrow();
  });
  it("merges and extracts actual PDF pages", async () => {
    const a = await PDFDocument.create();
    a.addPage();
    const b = await PDFDocument.create();
    b.addPage();
    b.addPage();
    const first = new File([new Uint8Array(await a.save())], "a.pdf"),
      second = new File([new Uint8Array(await b.save())], "b.pdf");
    const merged = await mergePdf([first, second]);
    expect((await PDFDocument.load(merged)).getPageCount()).toBe(3);
    const selected = await extractPdf(new File([merged as Uint8Array<ArrayBuffer>], "merged.pdf"), "2-3");
    expect((await PDFDocument.load(selected)).getPageCount()).toBe(2);
  });
  it("handles multiline quoted CSV, escaped quotes and a UTF-8 BOM", () => {
    expect(csvToRows('\uFEFFname,note\r\n张三,"hello\n""world"""')).toEqual([
      ["name", "note"],
      ["张三", 'hello\n"world"'],
    ]);
    expect(JSON.parse(csvToJson("name,age\n张三,30"))).toEqual([{ name: "张三", age: "30" }]);
    expect(() => csvToJson("a,a\n1,2")).toThrow();
    expect(() => csvToRows('a,"bad')).toThrow();
  });
  it("neutralizes spreadsheet formulas and quotes commas", () => {
    const output = jsonToCsv(JSON.stringify([{ name: "=1+1", note: "a,b" }]));
    expect(output).toContain('"\'=1+1"');
    expect(output).toContain('"a,b"');
    expect(jsonToCsv('[{"constructor":"value"}, {"other": " =1+1"}]')).not.toContain("[native code]");
    expect(jsonToCsv('[{"other": " =1+1"}]')).toContain("' =1+1");
  });
});
