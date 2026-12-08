<template>
  <div ref="panel" class="talent-decoration-stack">
    <slot name="header" :add-layer="addLayer" :can-add-layer="layers.length < TALENT_MAX_DECORATION_LAYERS" />
    <ol class="talent-decoration-stack__list" :aria-label="t('talents.layers.order')">
      <li v-for="row in rows" :key="row.entry.id" :data-stack-id="row.entry.id"
        class="talent-decoration-stack__item"
        :class="[
          { 'talent-decoration-stack__item--nested': row.parent, 'talent-decoration-stack__item--selected': isSelected(row.entry) },
          dropTarget?.id === row.entry.id ? 'talent-decoration-stack__item--drop-' + dropTarget.position : '',
        ]"
        @dragover="dragOver($event, row)" @drop="drop($event, row)">
        <span draggable="true" class="talent-decoration-stack__grip" aria-hidden="true"
          @dragstart="startDrag($event, row.entry.id)" @dragend="clearDrag"><v-icon icon="mdi-drag-vertical" size="16" /></span>
        <input v-if="renameId === row.entry.id" v-model="renameValue" class="talent-decoration-stack__name-input"
          :aria-label="t('talents.layers.name')" maxlength="200" @blur="finishRename()"
          @keydown.enter.prevent="finishRename(true)" @keydown.esc.stop.prevent="cancelRename" />
        <button v-else type="button" class="talent-decoration-stack__label" :aria-pressed="isSelected(row.entry)"
          :title="row.label" @click="select(row.entry)">
          <v-icon :icon="row.entry.type === 'layer' ? 'mdi-layers-outline' : 'mdi-shape-outline'" size="17" />
          <span>{{ row.label }}</span>
        </button>
        <button type="button" class="talent-decoration-stack__action" :disabled="row.index === 0"
          :aria-label="t('talents.layers.up', { name: row.label })" :title="t('talents.layers.up', { name: row.label })"
          @click="moveStep(row, -1)"><v-icon icon="mdi-chevron-up" size="17" /></button>
        <button type="button" class="talent-decoration-stack__action" :disabled="row.index === row.count - 1"
          :aria-label="t('talents.layers.down', { name: row.label })" :title="t('talents.layers.down', { name: row.label })"
          @click="moveStep(row, 1)"><v-icon icon="mdi-chevron-down" size="17" /></button>
        <template v-if="row.entry.type === 'layer'">
          <button type="button" class="talent-decoration-stack__action"
            :aria-label="t('talents.layers.edit', { name: row.label })" :title="t('talents.layers.edit', { name: row.label })"
            @click="startRename(row.entry)"><v-icon icon="mdi-pencil-outline" size="16" /></button>
          <button type="button" class="talent-decoration-stack__action talent-decoration-stack__action--remove"
            :aria-label="t('talents.layers.remove', { name: row.label })" :title="t('talents.layers.remove', { name: row.label })"
            @click="removeLayer(row.entry)"><v-icon icon="mdi-delete-outline" size="16" /></button>
        </template>
        <v-menu v-else-if="layers.length">
          <template #activator="{ props: activator }">
            <button v-bind="activator" type="button" class="talent-decoration-stack__action"
              :aria-label="t('talents.layers.assign', { name: row.label })" :title="t('talents.layers.assign', { name: row.label })">
              <v-icon icon="mdi-folder-move-outline" size="16" />
            </button>
          </template>
          <v-list density="compact">
            <v-list-item :title="t('talents.layers.ungrouped')" :disabled="!row.parent" @click="assignLayer(row, null)" />
            <v-list-item v-for="layer in layers" :key="layer.id" :title="layer.name"
              :disabled="row.parent === layer.id" @click="assignLayer(row, layer.id)" />
          </v-list>
        </v-menu>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { TALENT_MAX_DECORATION_LAYERS, type TalentDecoration, type TalentDecorationLayer, type TalentDecorationStackEntry } from '@shared/rooms/talents.types';

const props = defineProps<{ shapes: TalentDecoration[]; selectedLayer: string | null; selectedShape: string | null }>();
const emit = defineEmits<{ 'select-layer': [id: string]; 'edit-shape': [id: string]; 'remove-layer': [id: string] }>();
const stack = defineModel<TalentDecorationStackEntry[]>({ required: true });
const { t } = useI18n();
const panel = ref<HTMLElement>();
const renameId = ref<string | null>(null);
const renameValue = ref('');
const layers = computed(() => stack.value.filter(entry => entry.type === 'layer'));
const shapes = computed(() => new Map(props.shapes.map(shape => [shape.id, shape])));
type Row = { entry: TalentDecorationStackEntry; parent: string | null; label: string; index: number; count: number };
type DropPosition = 'before' | 'after' | 'inside';
const rows = computed<Row[]>(() => stack.value.flatMap((entry, index) => {
  const shapeLabel = (id: string) => {
    const shape = shapes.value.get(id);
    return shape?.name?.trim() || shape?.text.trim() || t('talents.design.newShape');
  };
  const top: Row = { entry, parent: null, index, count: stack.value.length, label: entry.type === 'layer' ? entry.name : shapeLabel(entry.id) };
  if (entry.type === 'shape') return [top];
  return [top, ...entry.shapeIds.map((id, index): Row => ({
    entry: { type: 'shape', id }, parent: entry.id, index, count: entry.shapeIds.length, label: shapeLabel(id),
  }))];
}));

function isSelected(entry: TalentDecorationStackEntry) {
  return entry.type === 'layer' ? props.selectedLayer === entry.id : props.selectedShape === entry.id;
}
function select(entry: TalentDecorationStackEntry) {
  if (entry.type === 'layer') emit('select-layer', entry.id);
  else emit('edit-shape', entry.id);
}
function addLayer() {
  if (layers.value.length >= TALENT_MAX_DECORATION_LAYERS) return;
  const layer: TalentDecorationLayer = { type: 'layer', id: crypto.randomUUID(), name: t('talents.layers.new'), shapeIds: [] };
  stack.value = [...stack.value, layer];
  void startRename(layer);
}
async function startRename(layer: TalentDecorationLayer) {
  renameId.value = layer.id;
  renameValue.value = layer.name;
  await nextTick();
  const input = panel.value?.querySelector<HTMLInputElement>('.talent-decoration-stack__name-input');
  input?.focus();
  input?.select();
}
async function focusLabel(id: string) {
  await nextTick();
  panel.value?.querySelector<HTMLButtonElement>(`[data-stack-id="${id}"] .talent-decoration-stack__label`)?.focus();
}
function finishRename(focus = false) {
  const id = renameId.value, name = renameValue.value.trim();
  if (!id) return;
  renameId.value = null;
  if (name) stack.value = stack.value.map(entry => entry.type === 'layer' && entry.id === id ? { ...entry, name } : entry);
  if (focus) void focusLabel(id);
}
function cancelRename() {
  const id = renameId.value;
  renameId.value = null;
  if (id) void focusLabel(id);
}
function removeLayer(layer: TalentDecorationLayer) {
  if (!window.confirm(t('talents.layers.confirmRemove', { name: layer.name }))) return;
  stack.value = stack.value.flatMap(entry => entry.id === layer.id
    ? layer.shapeIds.map(id => ({ type: 'shape' as const, id })) : [entry]);
  emit('remove-layer', layer.id);
  const next = layer.shapeIds[0] ?? stack.value[0]?.id;
  if (next) void focusLabel(next);
  else void nextTick(() => panel.value?.querySelector('button')?.focus());
}

function moveStep(row: Row, direction: -1 | 1) {
  const index = row.index + direction;
  if (index < 0 || index >= row.count) return;
  const swap = <T>(items: T[]) => {
    const next = [...items];
    [next[row.index], next[index]] = [next[index]!, next[row.index]!];
    return next;
  };
  stack.value = row.parent
    ? stack.value.map(entry => entry.type === 'layer' && entry.id === row.parent ? { ...entry, shapeIds: swap(entry.shapeIds) } : entry)
    : swap(stack.value);
}
function relocate(source: Row, parent: string | null, neighbor: string | null, after: boolean) {
  const entries = stack.value.filter(entry => entry.id !== source.entry.id).map(entry => entry.type === 'layer'
    ? { ...entry, shapeIds: entry.shapeIds.filter(id => id !== source.entry.id) } : entry);
  if (parent) {
    const layer = entries.find(entry => entry.type === 'layer' && entry.id === parent);
    if (!layer || layer.type !== 'layer' || source.entry.type !== 'shape') return;
    const index = neighbor ? layer.shapeIds.indexOf(neighbor) : -1;
    layer.shapeIds.splice(index < 0 ? layer.shapeIds.length : index + Number(after), 0, source.entry.id);
  } else {
    const index = neighbor ? entries.findIndex(entry => entry.id === neighbor) : -1;
    entries.splice(index < 0 ? entries.length : index + Number(after), 0, source.entry);
  }
  stack.value = entries;
}
function assignLayer(row: Row, layer: string | null) {
  if (row.parent === layer) return;
  relocate(row, layer, layer ? null : row.parent, true);
}

const dragId = ref<string | null>(null);
const dropTarget = ref<{ id: string; position: DropPosition } | null>(null);
function startDrag(event: DragEvent, id: string) {
  if (!event.dataTransfer) return;
  event.dataTransfer.setData('text/plain', id);
  event.dataTransfer.effectAllowed = 'move';
  dragId.value = id;
}
function clearDrag() { dragId.value = null; dropTarget.value = null; }
function targetPosition(event: DragEvent, source: Row, target: Row): DropPosition | null {
  if (source.entry.id === target.entry.id || (source.entry.type === 'layer' && target.parent)) return null;
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const fraction = (event.clientY - box.top) / box.height;
  if (target.entry.type === 'layer' && source.entry.type === 'shape' && fraction >= .25 && fraction <= .75) return 'inside';
  return fraction < .5 ? 'before' : 'after';
}
function dragOver(event: DragEvent, target: Row) {
  const source = rows.value.find(row => row.entry.id === dragId.value);
  const position = source && targetPosition(event, source, target);
  dropTarget.value = position ? { id: target.entry.id, position } : null;
  if (position) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }
}
function drop(event: DragEvent, target: Row) {
  const source = rows.value.find(row => row.entry.id === dragId.value);
  clearDrag();
  if (!source) return;
  event.preventDefault();
  const position = targetPosition(event, source, target);
  if (!position) return;
  if (position === 'inside') relocate(source, target.entry.id, null, true);
  else relocate(source, target.parent, target.entry.id, position === 'after');
}
</script>

<style scoped lang="scss" src="@/assets/styles/features/rooms/talents/talent-decoration-stack.scss"></style>
