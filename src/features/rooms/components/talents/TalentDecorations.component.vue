<template>
  <div v-for="(shape, index) in decorations" :key="shape.id" class="talent-decorations" :class="['talent-decorations--' + shape.shape, { 'talent-decorations--editable': editable, 'talent-decorations--layer-member': selectedShapes?.has(shape.id), 'talent-decorations--resizing': resizing === shape.id }]" :data-decoration-id="shape.id" :tabindex="editable ? -1 : undefined" @pointerup="editable && $event.pointerType === 'touch' && ($event.currentTarget as HTMLElement).focus({ preventScroll: true })" :style="{ '--talent-decoration-artwork-z': index - decorations.length, '--talent-decorations-left': shape.x + offset.x + 'px', '--talent-decorations-top': shape.y + offset.y + 'px', '--talent-decorations-width': shape.width + 'px', '--talent-decorations-height': shape.height + 'px', ...shapeColorStyle(shape), '--talent-decorations-font-size': shape.fontSize + 'px' }">
    <svg class="talent-decorations__decoration-background" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" :style="{ '--talent-decoration-rotation': (shape.rotation ?? 0) + 'deg' }">
      <g :transform="`translate(50 50) scale(${shape.flipX ? -1 : 1} ${shape.flipY ? -1 : 1}) translate(-50 -50)`">
        <circle v-if="shape.shape === 'circle'" cx="50" cy="50" r="50" />
        <ellipse v-else-if="shape.shape === 'ellipse'" cx="50" cy="50" rx="50" ry="50" />
        <polygon v-else-if="polygonPoints[shape.shape]" :points="polygonPoints[shape.shape]" />
        <template v-else-if="shape.shape === 'freeForm'">
          <polygon v-if="shape.geometry?.closed && shape.geometry.points.length >= 3" :points="drawingPoints(shape)" />
          <polyline v-else :points="drawingPoints(shape)" />
        </template>
        <rect v-else x="0" y="0" width="100" height="100" :rx="shape.shape === 'rounded' ? 10 : 0" />
        <path v-if="shape.centerLines" class="talent-decorations__center-lines" :d="centerLinePath(shape)" />
      </g>
    </svg>
    <div class="talent-decorations__decoration-text" :style="{ '--talent-decorations-decoration-text-font-weight': shape.bold ? '700' : '400', '--talent-decorations-decoration-text-font-style': shape.italic ? 'italic' : 'normal', '--talent-decorations-decoration-text-text-decoration': [shape.underline ? 'underline' : '', shape.strikethrough ? 'line-through' : ''].filter(Boolean).join(' ') || 'none' }"><span>{{ shape.text }}</span></div>
    <div v-if="editable && !selectedShapes?.has(shape.id)" class="talent-decorations__decoration-actions">
      <button type="button" class="talent-decorations__decoration-control" :aria-label="t('talents.design.moveShape')" :title="t('talents.design.moveShape')" @pointerdown="start($event, shape)" @keydown="moveWithKeys($event, shape)"><v-icon icon="mdi-cursor-move" size="16" /></button>
      <button type="button" class="talent-decorations__decoration-control" :aria-label="t('talents.design.editShape')" @click.stop="emit('edit', shape.id)"><v-icon icon="mdi-pencil-outline" size="15" /></button>
    </div>
    <button v-if="editable && !selectedShapes?.has(shape.id)" v-for="edge in resizeEdges" :key="edge" type="button" class="talent-decorations__decoration-resize-handle" :class="'talent-decorations__decoration-resize-handle--resize-' + edge" :aria-label="t('talents.design.resizeShape') + ' (' + t('talents.design.resizeEdges.' + edge) + ')'" :title="t('talents.design.resizeHint')" @pointerdown="start($event, shape, edge)" @keydown="resizeWithKeys($event, shape, edge)" @click.stop />
  </div>
</template>
<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { talentColors as colors } from '@/features/rooms/components/talents/talent-colors';
import { hexToRgb, relativeLuminance } from '@/shared/utils/colors';
import { TALENT_SHAPE_DEFAULT_BACKGROUND_OPACITY, type TalentDecoration } from '@shared/rooms/talents.types';
function shapeColorStyle(shape: TalentDecoration) {
  const custom = shape.customColor ? hexToRgb(shape.customColor) : null;
  const rgb = custom ? [custom.r, custom.g, custom.b].join(',') : colors[shape.color];
  const opacity = (shape.backgroundOpacity ?? TALENT_SHAPE_DEFAULT_BACKGROUND_OPACITY) / 100;
  let labelColor = 'inherit';
  // Keep the label legible as the fill approaches the same color as the foreground.
  if (opacity >= .6) {
    if (!custom && shape.color === 'primary') labelColor = 'rgb(var(--v-theme-on-primary))';
    else if (!custom && shape.color === 'neutral') labelColor = 'rgb(var(--v-theme-surface))';
    else {
      const [r = 0, g = 0, b = 0] = rgb.split(',').map(Number);
      labelColor = relativeLuminance({ r, g, b }) > .179 ? '#000' : '#fff';
    }
  }
  return {
    '--shape-rgb': rgb,
    '--talent-decoration-fill-opacity': opacity,
    '--talent-decoration-label-color': labelColor,
  };
}

const polygonPoints: Partial<Record<TalentDecoration['shape'], string>> = {
  triangle: '50,0 100,100 0,100',
  hexagon: '25,0 75,0 100,50 75,100 25,100 0,50',
  octagon: '30,0 70,0 100,30 100,70 70,100 30,100 0,70 0,30',
  diamond: '50,0 100,50 50,100 0,50',
  pentagon: '50,0 100,36.56 80.85,100 19.15,100 0,36.56',
  star: '50,0 62.77,36.26 100,37.36 70.21,60.44 80.85,100 50,76.92 19.15,100 29.79,60.44 0,37.36 37.23,36.26',
};

function centerLinePath(shape: TalentDecoration) {
  let points = polygonPoints[shape.shape];
  if (!points) {
    switch (shape.shape) {
      case 'circle':
      case 'ellipse':
        points = '50,0 100,50 50,100 0,50';
        break;
      case 'rounded':
        // The diagonals meet the 10-unit corner arcs inside the rectangle's bounds.
        points = '2.93,2.93 97.07,2.93 97.07,97.07 2.93,97.07';
        break;
      case 'freeForm':
        points = drawingPoints(shape);
        break;
      default:
        points = '0,0 100,0 100,100 0,100';
    }
  }
  return points ? points.split(' ').map(point => 'M50,50L' + point).join(' ') : '';
}

function drawingPoints(shape: TalentDecoration) {
  return shape.geometry?.points.map(point => point.x + ',' + point.y).join(' ') ?? '';
}
const props = defineProps<{ decorations: TalentDecoration[]; selectedShapes?: ReadonlySet<string>; editable?: boolean; offset: { x: number; y: number }; zoom: number; snap?: (shape: TalentDecoration, x: number, y: number) => { x: number; y: number } }>();
const emit = defineEmits<{ move: [id: string, x: number, y: number]; resize: [id: string, width: number, height: number]; edit: [id: string]; 'gesture-start': []; 'gesture-end': [] }>();
const { t } = useI18n();

const resizeEdges = ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'] as const;
type ResizeEdge = typeof resizeEdges[number];
const resizing = ref<string | null>(null);
let cleanup = () => {};
function start(event: PointerEvent, shape: TalentDecoration, edge?: ResizeEdge) {
  if (event.button !== 0) return;
  event.preventDefault(); event.stopPropagation(); cleanup(); emit('gesture-start');
  const original = { ...shape }, startX = event.clientX, startY = event.clientY, scale = props.zoom;
  resizing.value = edge ? shape.id : null;
  let finished = false;
  const move = (next: PointerEvent) => {
    const dx = (next.clientX - startX) / scale, dy = (next.clientY - startY) / scale;
    if (edge) {
      const resizeX = edge.includes('w') ? original.x : original.x + original.width;
      const resizeY = edge.includes('n') ? original.y : original.y + original.height;
      emitBounds(shape.id, resizeBounds(original, edge, snapResizeDelta(resizeX, dx), snapResizeDelta(resizeY, dy)));
    }
    else { const point = props.snap?.(original, original.x + dx, original.y + dy) ?? { x: Math.round((original.x + dx) / 20) * 20, y: Math.round((original.y + dy) / 20) * 20 }; emit('move', shape.id, point.x, point.y); }
  };
  const end = () => cleanup();
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); window.addEventListener('blur', end);
  cleanup = () => { if (finished) return; finished = true; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); window.removeEventListener('blur', end); resizing.value = null; emit('gesture-end'); };
}
function moveWithKeys(event: KeyboardEvent, shape: TalentDecoration) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault(); event.stopPropagation();
  emit('gesture-start');
  emit('move', shape.id, shape.x + (event.key === 'ArrowLeft' ? -20 : event.key === 'ArrowRight' ? 20 : 0), shape.y + (event.key === 'ArrowUp' ? -20 : event.key === 'ArrowDown' ? 20 : 0));
  emit('gesture-end');
}
function snapResizeDelta(edgePosition: number, delta: number) {
  // Snap the dragged edge itself, even when its starting position was off-grid.
  return Math.abs(delta) < 1 ? 0 : Math.round((edgePosition + delta) / 20) * 20 - edgePosition;
}
function resizeBounds(shape: TalentDecoration, edge: ResizeEdge, dx: number, dy: number) {
  if (shape.shape === 'circle') {
    const delta = edge.includes('e') ? dx : edge.includes('w') ? -dx : edge.includes('s') ? dy : -dy;
    const size = Math.max(24, Math.min(5000, shape.width + delta));
    return { x: edge.includes('w') ? shape.x + shape.width - size : shape.x, y: edge.includes('n') ? shape.y + shape.height - size : shape.y, width: size, height: size };
  }
  let left = shape.x, top = shape.y, right = shape.x + shape.width, bottom = shape.y + shape.height;
  if (edge.includes('e')) right = Math.min(left + 5000, Math.max(left + 24, right + dx));
  if (edge.includes('s')) bottom = Math.min(top + 5000, Math.max(top + 24, bottom + dy));
  if (edge.includes('w')) left = Math.max(right - 5000, Math.min(right - 24, left + dx));
  if (edge.includes('n')) top = Math.max(bottom - 5000, Math.min(bottom - 24, top + dy));
  return { x: left, y: top, width: right - left, height: bottom - top };
}
function emitBounds(id: string, bounds: { x: number; y: number; width: number; height: number }) { emit('move', id, bounds.x, bounds.y); emit('resize', id, bounds.width, bounds.height); }
function resizeWithKeys(event: KeyboardEvent, shape: TalentDecoration, edge: ResizeEdge) {
  const delta = ({ ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] } as Record<string, [number, number]>)[event.key];
  if (!delta) return;
  event.preventDefault(); event.stopPropagation(); cleanup(); emit('gesture-start');
  emitBounds(shape.id, resizeBounds(shape, edge, delta[0], delta[1])); emit('gesture-end');
}
onBeforeUnmount(() => cleanup());
</script>
<style scoped lang="scss" src="@/assets/styles/features/rooms/talents/talent-decorations.scss"></style>
