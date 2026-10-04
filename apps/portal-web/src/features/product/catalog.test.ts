import { describe, expect, it } from 'vitest';
import { allProducts, productsIn, searchProducts } from './catalog';

describe('公开产品搜索', () => {
  it('空白查询保留全部结果', () => {
    expect(searchProducts(allProducts(), '  ')).toEqual(allProducts());
  });
  it('中文名称和产品说明都能搜索', () => {
    expect(searchProducts(allProducts(), '房贷').map((p) => p.slug)).toContain('mortgage-planner');
    expect(searchProducts(allProducts(), '提前还款').map((p) => p.slug)).toContain(
      'mortgage-planner',
    );
  });
  it('支持全角输入、大小写及多个关键词', () => {
    expect(searchProducts(allProducts(), 'ＡＩ   模型').map((p) => p.slug)).toContain(
      'ai-model-hub',
    );
    expect(searchProducts(allProducts(), 'MortgagePlanner').map((p) => p.slug)).toEqual([
      'mortgage-planner',
    ]);
  });
  it('交付形态筛选与搜索同时生效', () => {
    expect(searchProducts(productsIn('desktop'), '房贷')).toHaveLength(0);
    expect(searchProducts(productsIn('online'), '房贷').map((p) => p.slug)).toEqual([
      'mortgage-planner',
    ]);
  });
  it('没有结果时返回空列表，查询中的 HTML 不执行', () => {
    expect(searchProducts(allProducts(), '<script>alert(1)</script>')).toHaveLength(0);
  });
});
