export const rooms = [
  { name: '厨房', items: [
    ['冰箱', '卡萨帝致境 549', 9700, '开门方向、散热空间与入户通道'],
    ['油烟机', '卡萨帝致境 Air', 5000, '吊柜宽度和烟道位置'],
    ['灶具', '卡萨帝 Dg 系列', 2200, '完整型号、气源与台面开孔图'],
    ['洗碗机', '卡萨帝 y6pro', 4999, '进排水位置及开门距离'],
    ['蒸烤箱', '凯度幂风', 6099, '柜体开口、散热要求和电源位置'],
  ] },
  { name: '卫浴', items: [
    ['热水器', '美的 M10s MAX', 2400, '请售后上门确认安装条件和辅材费'],
    ['马桶', '九牧净界 Ultra ZS870', 3200, '对应卫生间的坑距和预留位置'],
    ['马桶', '九牧 SQ9460', 1500, '单独量坑距，核对门扇活动空间'],
  ] },
  { name: '清洁洗护', items: [
    ['洗衣机', '小乌梅 5.0', 3890, '机身深度、开门空间和地漏位置'],
    ['扫地机', '追觅 x50pro 超薄上下水', 4100, '基站进排水和机器人进出通道'],
  ] },
  { name: '客厅与入户', items: [
    ['电视', 'vidda 发现 x2027，100 寸', 7589, '带包装尺寸、电梯和上楼费'],
    ['门锁', '鹿客 V6 MAX', 2285, '门厚、开门方向和适配费用'],
  ] },
] as const;

export type Budget = Record<string, { excluded?: boolean; price?: string }>;
type Appliance = (typeof rooms)[number]['items'][number];
export const appliances = rooms.flatMap<Appliance>(({ items }) => items);

export function total(items: readonly Appliance[], budget: Budget) {
  return items.reduce((sum, [, model, price]) => {
    const choice = budget[model];
    if (choice?.excluded) return sum;
    return sum + (choice?.price ? Number(choice.price) : price);
  }, 0);
}

export function readBudget(raw: string): Budget {
  const parsed = JSON.parse(raw);
  const data: Budget = {};
  for (const [, model] of appliances) {
    const row = parsed?.[model];
    if (row) data[model] = {
      price: typeof row.price === 'string' && /^\d{1,7}$/.test(row.price) ? row.price : '',
      excluded: row.excluded === true,
    };
  }
  return data;
}

export const car = { bought: '2024-11-16', recorded: '2026-12-12', km: 32342, initial: 425, range: 424 };
export const elapsedDays = (Date.parse(car.recorded) - Date.parse(car.bought)) / 86400000;
