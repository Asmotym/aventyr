<template>
  <div class="talent-color-picker" role="group" :aria-label="label || t('talents.design.shapeColor')">
    <button
      v-for="(rgb, color) in talentColors" :key="color" type="button" class="talent-color-picker__swatch"
      :class="{ 'talent-color-picker__swatch--selected': model === color && !customColor }"
      :style="{ ...talentColorStyle(color), '--swatch-color': `rgb(${rgb})` }"
      :title="t('talents.design.shapeColors.' + color)" :aria-label="t('talents.design.shapeColors.' + color)"
      :aria-pressed="model === color && !customColor" @click="selectPreset(color)"
    ><v-icon v-if="model === color && !customColor" icon="mdi-check" size="17" /></button>
    <AppColorPicker v-if="allowCustom" :model-value="customColor ?? '#808080'" :label="t('talents.design.customShapeColor')" @update:model-value="customColor = $event">
      <template #activator="{ props: activator }">
        <button
          v-bind="activator" type="button" class="talent-color-picker__swatch talent-color-picker__swatch--custom"
          :class="{ 'talent-color-picker__swatch--selected': customColor }"
          :style="{ '--swatch-color': customColor ?? 'rgb(var(--v-theme-primary))' }"
          :title="t('talents.design.customShapeColor')" :aria-label="t('talents.design.customShapeColor')" :aria-pressed="!!customColor"
        ><v-icon v-if="customColor" icon="mdi-check" size="17" /></button>
      </template>
    </AppColorPicker>
  </div>
</template>
<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { TalentColor } from '@shared/rooms/talents.types';
import AppColorPicker from '@/shared/ui/AppColorPicker.component.vue';
import { talentColors, talentColorStyle } from '@/features/rooms/components/talents/talent-colors';

defineProps<{ label?: string; allowCustom?: boolean }>();
const model = defineModel<TalentColor>({ default: 'primary' });
const customColor = defineModel<string>('customColor');
const { t } = useI18n();

function selectPreset(color: TalentColor) {
  model.value = color;
  if (customColor.value !== undefined) customColor.value = undefined;
}
</script>
<style scoped lang="scss" src="@/assets/styles/features/rooms/talents/talent-color-picker.scss"></style>
