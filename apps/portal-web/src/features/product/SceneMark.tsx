import type { CSSProperties } from 'react';
import { PlaygroundIcon } from '@/features/home/PlaygroundArt';
import type { Scene } from './catalog';

/**
 * 场景色对写进 CSS 变量。样式表只认 --scene-bg / --scene-ink，
 * 新增场景只改 messages.scenes，不用动 CSS（ADR-0017）。
 */
export function sceneStyle(scene: Scene | undefined): CSSProperties | undefined {
  if (!scene) return undefined;
  return {
    '--scene-bg': `var(--on-color-home-${scene.tone})`,
    '--scene-ink': `var(--on-color-home-${scene.tone}-ink)`,
  } as CSSProperties;
}

export function SceneSymbol({ scene, className = '' }: { scene: Scene; className?: string }) {
  return (
    <span className={'on-scene-symbol ' + className}>
      <PlaygroundIcon name={scene.icon} />
    </span>
  );
}
