import {
  productionFields,
  type ProductionInput,
  type DesignerItem,
} from "../../../shared/production";

export function seedFromQueue(items: DesignerItem[]): ProductionInput {
  return productionFields.parse({
    title:
      items
        .map((i) => i.productName)
        .join(" + ")
        .slice(0, 150) || "Lệnh sản xuất",
    instructionRaw: items
      .map((i) => i.instructionRaw)
      .filter(Boolean)
      .join("\n")
      .slice(0, 5000),
    totalSheets: 0,
    isUrgent: items.some((i) => i.isUrgent),
    items: items.map((i) => ({
      id: crypto.randomUUID(),
      productName: i.productName,
      quantity: i.remainingQuantity,
      designVersionId: i.designVersionId,
      allocations: [
        {
          id: crypto.randomUUID(),
          salesItemId: i.id,
          quantity: i.remainingQuantity,
        },
      ],
    })),
  });
}
