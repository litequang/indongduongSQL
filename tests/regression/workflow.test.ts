import assert from "node:assert/strict";
import { test } from "node:test";
import { parseQuickOrderText } from "../../shared/quick-order-parser";
import { findUniquePrinterMatch } from "../../shared/printer-matching";
import { createSynchronousSubmissionLock } from "../../shared/submission-lock";
test("ported quick order parser and unambiguous active specialist matching", () => {
  const p = parseQuickOrderText("Mỗi màu 2600 tờ BB58 42x56 @Thoin");
  assert.equal(p.quantity, 2600);
  assert.equal(p.paperType, "BB");
  assert.equal(p.paperGsm, "58");
  assert.equal(p.paperWidth, "42");
  assert.equal(p.paperHeight, "56");
  assert.equal(p.printerName, "Thoin");
  const users = [
    { id: "p1", name: "Nguyễn Văn Thời", role: "PRINTER", active: true },
    { id: "p2", name: "Lê Minh", role: "PRINTER", active: true },
  ];
  assert.equal(findUniquePrinterMatch("Giao @Thoin", users)?.id, "p1");
  assert.equal(
    findUniquePrinterMatch("Thời", [...users, { ...users[0], id: "p3" }]),
    undefined,
  );
  assert.equal(
    findUniquePrinterMatch("Thời", [{ ...users[0], active: false }]),
    undefined,
  );
  assert.equal(
    findUniquePrinterMatch("Thời", [{ ...users[0], role: "MANAGER" }]),
    undefined,
  );
});
test("ported synchronous duplicate submit lock used by SQL composer", () => {
  const lock = createSynchronousSubmissionLock();
  assert(lock.tryAcquire());
  assert(!lock.tryAcquire());
  assert(!lock.tryAcquire());
  assert(lock.isLocked());
  lock.release();
  assert(!lock.isLocked());
  assert(lock.tryAcquire());
});
test("quick sheets ignore contact, GSM, tags and bag counts", () => {
  const p = parseQuickOrderText(
    "Xưởng thử - 0900000000 - mỗi màu 2600 tờ BB58 - 42×56 @Thợ thử #SAPO-9821 #banhmi",
  );
  assert.equal(p.quantity, 2600);
  assert.equal(p.paperGsm, "58");
  assert.equal(p.printerName, "Thợ thử");
  assert.equal(p.sapoCode, "SAPO-9821");
  assert.equal(parseQuickOrderText("Duplex 250 500 tờ").quantity, 500);
  assert.equal(parseQuickOrderText("0900000000 2600 tờ 50x60").quantity, 2600);
  assert.equal(
    parseQuickOrderText("Duplex 250 25x48 2.600 tờ @Thử").quantity,
    2600,
  );
  assert.equal(
    parseQuickOrderText("BB58 42x56 5000 túi #SAPO-1234").quantity,
    undefined,
  );
  assert.equal(parseQuickOrderText("BB58 42x56 5000").quantity, 5000);
  assert.equal(parseQuickOrderText("100 tờ 25x50 đỏ").color, "Đỏ");
  assert.equal(parseQuickOrderText("100 tờ 25x50 đỏ").paperGsm, undefined);
});
test("printer mention cannot match just a shared job title or surname", () => {
  const staff = [
    { id: "a", name: "Thợ in 01", role: "PRINTER" },
    { id: "b", name: "Nguyễn An Bình", role: "PRINTER" },
  ];
  assert.equal(findUniquePrinterMatch("Thợ thử", staff), undefined);
  assert.equal(findUniquePrinterMatch("Nguyễn An Khác", staff), undefined);
  assert.equal(findUniquePrinterMatch("Thợ in 01", staff)?.id, "a");
});
