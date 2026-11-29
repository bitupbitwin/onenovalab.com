import 'server-only';

export const ownerLearnCategory = { code: 'engineering', name: '工程原理' } as const;

export const ownerLearnModules = [
  {
    slug: 'pid',
    title: 'PID 交互式教学实验室',
    blurb: '用四个真实场景理解 PID：直流电机调速、恒温箱控温、无人机定高、摄像头光学防抖。',
    meta: '10 个仿真画布 · 4 个场景',
    entry: '/learn-modules/pid/pid-tutorial.html',
    category: ownerLearnCategory.code,
    files: ['pid-tutorial.html'],
  },
  {
    slug: 'fra',
    title: 'FRA 测试学习包',
    blurb:
      '频率响应分析：扫频与 Bode 图、FPGA 在测试里做了什么、三种测试模式，以及一个 PID ↔ PM/GM 交互实验台。',
    meta: '1 篇主文档 · 4 个动画',
    entry: '/learn-modules/fra/index.html',
    category: ownerLearnCategory.code,
    files: [
      'index.html',
      'FRA测试详解.md',
      'anim1_fra_principle.html',
      'anim2_fpga_flow.html',
      'anim3_three_modes.html',
      'anim4_pid_bode.html',
    ],
  },
] as const;
