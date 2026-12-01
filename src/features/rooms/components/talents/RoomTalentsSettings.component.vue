<template>
  <div v-if="snapshot?.canManage" class="talents-ui room-talents-settings">
    <v-btn v-if="archiveOpen" variant="text" prepend-icon="mdi-arrow-left" class="mb-4" @click="archiveOpen = false">{{ t('talents.archive.back') }}</v-btn>
    <header class="talent-feature-hero">
      <div class="talent-feature-hero__icon"><v-icon icon="mdi-file-tree-outline" size="38" /></div>
      <div class="talent-feature-hero__copy"><h2>{{ t(archiveOpen ? 'talents.archive.title' : 'talents.title') }}</h2><p>{{ t(archiveOpen ? 'talents.archive.hint' : 'talents.settingsDescription') }}</p></div>
      <span class="talent-feature-hero__count">{{ archiveOpen ? archivedCount : snapshot.trees.length - archivedCount }}</span>
    </header>

    <section v-if="!archiveOpen" class="talent-section room-talents-settings__talent-enable-section">
      <div><h3>{{ t('talents.enabled') }}</h3><p>{{ t('talents.design.enableHint') }}</p></div>
      <v-switch :model-value="snapshot.settings.enabled" :aria-label="t('talents.enabled')" inset color="primary" hide-details density="comfortable" :disabled="service.state.busy" @update:model-value="setting('enabled', !!$event)" />
    </section>
    <template v-if="snapshot.settings.enabled || archiveOpen">
      <section v-if="!archiveOpen" class="talent-section">
        <div class="talent-section__heading"><span class="room-talents-settings__talent-wallet-icon"><v-icon icon="mdi-circle-multiple-outline" size="25" /></span><div><h3>{{ t('talents.global') }}</h3><p>{{ t('talents.design.globalHint') }}</p></div><v-switch :model-value="snapshot.settings.globalEnabled" :aria-label="t('talents.globalEnabled')" inset color="primary" hide-details density="comfortable" :disabled="service.state.busy" @update:model-value="setting('globalEnabled', !!$event)" /></div>
        <div v-if="snapshot.settings.globalEnabled" class="room-talents-settings__talent-global-controls">
          <v-text-field :model-value="snapshot.settings.maxGlobal" type="number" min="0" :label="t('talents.maxPoints')" variant="outlined" density="comfortable" hide-details :disabled="service.state.busy" @change="setting('maxGlobal', Number(($event.target as HTMLInputElement).value))" />
          <v-btn color="primary" variant="tonal" prepend-icon="mdi-account-cash-outline" @click="distribution = 'global'">{{ t('talents.distributeGlobal') }}</v-btn>
        </div>
      </section>
      <div class="talent-section__heading room-talents-settings__talent-gallery-heading"><v-icon icon="mdi-source-branch" /><div><h3>{{ t(archiveOpen ? 'talents.archive.title' : 'talents.design.yourTrees') }}</h3><p>{{ t(archiveOpen ? 'talents.archive.galleryHint' : 'talents.design.galleryHint') }}</p></div><v-chip size="small" variant="tonal">{{ archiveOpen ? archivedCount : snapshot.trees.length + '/50' }}</v-chip></div>
      <div class="room-talents-settings__talent-tree-grid">
        <article v-for="{ tree, depth } in orderedTrees" :key="tree.id" class="talent-tree-card" :data-depth="depth">
          <button type="button" class="talent-tree-card__preview" :aria-label="t('talents.edit') + ': ' + tree.name" @click="edit(tree)"><TalentTreePreview /></button>
          <div class="talent-tree-card__body"><div v-if="depth > 0" class="room-talents-settings__talent-tree-parent-path"><v-icon icon="mdi-subdirectory-arrow-right" size="14" />{{ parentPath(tree) }}</div><div class="talent-tree-card__title"><span class="room-talents-settings__talent-card-icon"><TalentImage :room-id="roomId" :image-id="tree.imageId" :icon="tree.icon" /></span><h3>{{ tree.name }}</h3></div><p>{{ tree.description || t('talents.design.noDescription') }}</p><div class="room-talents-settings__talent-tree-meta"><span><v-icon icon="mdi-star-four-points-outline" size="14" />{{ t('talents.design.talentCount', tree.nodes.length) }}</span><span><v-icon icon="mdi-layers-outline" size="14" />{{ t('talents.design.subtreeCount', tree.subtrees.length) }}</span></div></div>
          <footer class="talent-tree-card__actions"><v-btn variant="tonal" color="primary" size="small" prepend-icon="mdi-pencil-outline" :aria-label="t('talents.edit')" @click="edit(tree)">{{ t('common.edit') }}</v-btn><v-spacer /><v-menu><template #activator="{ props: menuProps }"><v-btn v-bind="menuProps" icon="mdi-export-variant" variant="text" size="small" :aria-label="t('talents.transfer.exportTree')" :title="t('talents.transfer.exportTree')" :disabled="transfer?.busy"><v-icon icon="mdi-export-variant" /></v-btn></template><v-list density="compact"><v-list-item prepend-icon="mdi-download-outline" :title="t('talents.transfer.downloadJSON')" @click="transfer?.exportTree(tree, 'download')" /><v-list-item prepend-icon="mdi-content-copy" :title="t('talents.transfer.copyJSON')" @click="transfer?.exportTree(tree, 'clipboard')" /></v-list></v-menu><v-btn icon="mdi-eye-outline" variant="text" size="small" :aria-label="t('talents.visibility')" :title="t('talents.visibility')" @click="visibilityTree = tree.id" /><v-btn v-if="tree.currency !== 'global'" icon="mdi-account-cash-outline" variant="text" size="small" :aria-label="t('talents.distribute')" :title="t('talents.distribute')" @click="distribution = tree.id" /><v-menu><template #activator="{ props: menuProps }"><v-btn v-bind="menuProps" icon="mdi-delete-outline" variant="text" size="small" :aria-label="t('talents.archive.actions')" :title="t('talents.archive.actions')" :disabled="service.state.busy" /></template><v-list density="compact"><v-list-item :prepend-icon="tree.archived ? 'mdi-archive-arrow-up-outline' : 'mdi-archive-outline'" :title="t(tree.archived ? 'talents.archive.restore' : 'talents.archive.archive')" @click="setArchived(tree.id, !tree.archived)" /><v-list-item prepend-icon="mdi-delete-outline" :title="t('talents.delete')" base-color="error" @click="requestDelete(tree.id)" /></v-list></v-menu></footer>
        </article>
        <div v-if="!archiveOpen" class="room-talents-settings__talent-add-tile">
          <button type="button" class="room-talents-settings__talent-create-action" :aria-label="t('talents.addTree')" :disabled="service.state.busy || transfer?.busy" @click="create()"><span><v-icon icon="mdi-plus" size="30" /></span><strong>{{ t('talents.addTree') }}</strong><small>{{ t('talents.design.addTreeHint') }}</small></button>
          <div class="room-talents-settings__talent-import-actions" role="group" :aria-label="t('talents.transfer.importTree')">
            <v-btn variant="tonal" color="primary" prepend-icon="mdi-file-upload-outline" :disabled="service.state.busy || transfer?.busy" @click="transfer?.openFile()">{{ t('talents.transfer.fileImport') }}</v-btn>
            <v-btn variant="outlined" prepend-icon="mdi-clipboard-text-outline" :disabled="service.state.busy || transfer?.busy" @click="transfer?.openClipboard()">{{ t('talents.transfer.clipboardImport') }}</v-btn>
          </div>
        </div>
      </div>
      <div v-if="archiveOpen && !archivedCount" class="talent-empty"><v-icon icon="mdi-archive-outline" size="42" /><h3>{{ t('talents.archive.empty') }}</h3></div>
    </template>
    <div v-else class="talent-empty"><v-icon icon="mdi-source-branch" size="46" /><h3>{{ t('talents.design.disabledTitle') }}</h3><p>{{ t('talents.design.disabledHint') }}</p></div>

    <div v-if="!archiveOpen" class="room-talents-settings__talent-archives-footer"><v-btn variant="tonal" color="primary" prepend-icon="mdi-archive-outline" @click="archiveOpen = true">{{ t('talents.archive.open') }}<v-chip size="x-small" variant="flat" class="ml-2">{{ archivedCount }}</v-chip></v-btn></div>


    <TalentTreeTransfer ref="transfer" :room-id="roomId" :user-id="userId" />
    <TalentEditor v-if="editing" :key="editing.id" v-model="editorOpen" :room-id="roomId" :user-id="userId" :tree="editing" />

    <v-dialog :model-value="!!distribution" :fullscreen="smAndDown" max-width="620" scrollable :transition="smAndDown ? 'dialog-bottom-transition' : 'dialog-transition'" :aria-label="t('talents.distribute')" @update:model-value="!$event && (distribution = null)">
      <v-card class="talents-ui talent-popup"><v-card-title class="talent-popup__heading"><span class="talent-popup__icon"><v-icon icon="mdi-account-cash-outline" size="30" /></span><div><div class="talents-ui__eyebrow">{{ distributionName }}</div><h2>{{ t('talents.distribute') }}</h2></div><AppCloseButton @click="distribution = null" /></v-card-title><v-divider />
        <v-card-text class="talent-popup__body"><p class="room-talents-settings__talent-dialog-hint">{{ t('talents.design.distributeHint') }}</p><div class="room-talents-settings__talent-member-list"><div v-for="member in snapshot.members" :key="member.userId" class="room-talents-settings__talent-member-row"><span class="talents-ui__avatar" aria-hidden="true">{{ member.name.slice(0, 1).toUpperCase() }}</span><span class="room-talents-settings__talent-member-name">{{ member.name }}</span><div class="room-talents-settings__talent-balance-stepper"><v-btn icon="mdi-minus" variant="text" size="small" :aria-label="t('talents.removePoint') + ' ' + member.name" :disabled="service.state.busy || balance(member.player) === 0" @click="setBalance(member.userId, balance(member.player) - 1)" /><v-text-field :model-value="balance(member.player)" type="number" min="0" variant="plain" density="compact" hide-details :aria-label="t('talents.points') + ' ' + member.name" :disabled="service.state.busy" @change="setBalance(member.userId, Number(($event.target as HTMLInputElement).value))" /><v-btn icon="mdi-plus" variant="text" size="small" :aria-label="t('talents.addPoint') + ' ' + member.name" :disabled="service.state.busy" @click="setBalance(member.userId, balance(member.player) + 1)" /></div></div></div></v-card-text><v-card-actions class="talent-popup__footer"><v-spacer /><v-btn color="primary" variant="flat" @click="distribution = null">{{ t('talents.design.done') }}</v-btn></v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog :model-value="!!visibilityTree" :fullscreen="smAndDown" max-width="560" scrollable :aria-label="t('talents.visibility')" @update:model-value="!$event && (visibilityTree = null)">
      <v-card class="talents-ui talent-popup"><v-card-title class="talent-popup__heading"><span class="talent-popup__icon"><v-icon icon="mdi-eye-outline" size="30" /></span><div><div class="talents-ui__eyebrow">{{ visibilityName }}</div><h2>{{ t('talents.visibility') }}</h2></div><AppCloseButton @click="visibilityTree = null" /></v-card-title><v-divider /><v-card-text class="talent-popup__body"><p class="room-talents-settings__talent-dialog-hint">{{ t('talents.visibilityHint') }}</p><div class="room-talents-settings__talent-member-list"><div v-for="member in snapshot.members" :key="member.userId" class="room-talents-settings__talent-member-row"><span class="talents-ui__avatar" aria-hidden="true">{{ member.name.slice(0, 1).toUpperCase() }}</span><span class="room-talents-settings__talent-member-name">{{ member.name }}</span><v-chip v-if="member.player.unlockedTreeIds?.includes(visibilityTree!)" size="x-small" color="primary" variant="tonal">{{ t('talents.progression.earned') }}</v-chip><v-btn v-if="visibilityDefinition?.accessMode === 'restricted'" size="small" :variant="member.player.grantedTreeIds?.includes(visibilityTree!) ? 'tonal' : 'text'" :color="member.player.grantedTreeIds?.includes(visibilityTree!) ? 'primary' : undefined" :aria-label="t(member.player.grantedTreeIds?.includes(visibilityTree!) ? 'talents.progression.revoke' : 'talents.progression.grant') + ' ' + member.name" :disabled="service.state.busy" @click="service.mutate({ op: 'access', treeId: visibilityTree!, targetUserId: member.userId, granted: !member.player.grantedTreeIds?.includes(visibilityTree!) })">{{ t(member.player.grantedTreeIds?.includes(visibilityTree!) ? 'talents.progression.revoke' : 'talents.progression.grant') }}</v-btn><span class="room-talents-settings__talent-visibility-label" :class="{ 'room-talents-settings__talent-visibility-label--visible': memberHasAccess(member.player, member.userId) }">{{ t(isHidden(member.userId) ? 'talents.design.hidden' : memberHasAccess(member.player, member.userId) ? 'talents.design.visible' : 'talents.progression.locked') }}</span><v-btn :icon="isHidden(member.userId) ? 'mdi-eye-off-outline' : 'mdi-eye-outline'" variant="tonal" size="small" :color="isHidden(member.userId) ? undefined : 'primary'" :aria-label="t(isHidden(member.userId) ? 'talents.showTree' : 'talents.hideTree') + ' ' + member.name" :aria-pressed="!isHidden(member.userId)" :disabled="service.state.busy" @click="service.mutate({ op: 'visibility', treeId: visibilityTree!, targetUserId: member.userId, visible: isHidden(member.userId) })" /></div></div></v-card-text><v-card-actions class="talent-popup__footer"><v-spacer /><v-btn color="primary" variant="flat" @click="visibilityTree = null">{{ t('talents.design.done') }}</v-btn></v-card-actions></v-card>
    </v-dialog>
    <v-dialog :model-value="!!deleting" max-width="560" :persistent="service.state.busy" :aria-label="t('talents.archive.confirmDelete')" @update:model-value="!$event && (deleting = null)"><v-card class="talents-ui talent-popup"><v-card-title class="talent-popup__heading"><span class="talent-popup__icon"><v-icon icon="mdi-delete-outline" size="28" /></span><div><h2>{{ t('talents.archive.confirmDelete') }}</h2></div></v-card-title><v-card-text class="talent-popup__body"><p class="room-talents-settings__talent-dialog-hint">{{ t('talents.archive.deletePrompt', { name: snapshot.trees.find(tree => tree.id === deleting)?.name ?? '' }) }}</p><p v-if="affected.length" class="room-talents-settings__talent-dialog-hint">{{ t('talents.deleteRefund') }}</p><div v-for="member in affected" :key="member.userId" class="room-talents-settings__talent-member-row"><span class="room-talents-settings__talent-member-name">{{ member.name }}</span><v-chip size="small" variant="tonal">{{ member.global }} {{ t('talents.global') }}</v-chip><v-chip size="small" variant="tonal">{{ member.tree }} {{ t('talents.treePoints') }}</v-chip></div></v-card-text><v-card-actions class="talent-popup__footer"><v-spacer /><v-btn :disabled="service.state.busy" @click="deleting = null">{{ t('common.cancel') }}</v-btn><v-btn color="error" variant="flat" :loading="service.state.busy" @click="remove(deleting!, affected.length > 0)">{{ t('talents.delete') }}</v-btn></v-card-actions></v-card></v-dialog>
  </div>
</template>
<script setup lang="ts">
import AppCloseButton from '@/shared/ui/AppCloseButton.vue';
import { computed, ref, onMounted } from 'vue';
import { useDisplay } from 'vuetify';
import '@/assets/styles/features/rooms/talents/talent-ui.scss';
import TalentTreePreview from '@/features/rooms/components/talents/TalentTreePreview.component.vue';
import { useI18n } from 'vue-i18n';
import { talentRoom } from '@/features/rooms/services/talents.service';
import { talentTreeRows, treeAccessible } from '@shared/rooms/talents';
import { newTalentTree, type TalentTree, type TalentSettings, type TalentPlayer, type TalentResult } from '@shared/rooms/talents.types';
import TalentTreeTransfer from '@/features/rooms/components/talents/TalentTreeTransfer.component.vue';
import TalentEditor from '@/features/rooms/components/talents/TalentEditor.component.vue';
import TalentImage from '@/features/rooms/components/talents/TalentImage.component.vue';
const props = defineProps<{ roomId: string; userId: string }>();
const { smAndDown } = useDisplay();
const { t } = useI18n(); const service = talentRoom(props.roomId, props.userId), snapshot = computed(() => service.state.snapshot);
onMounted(() => service.load());
const archiveOpen = ref(false);
const archivedCount = computed(() => snapshot.value?.trees.filter(tree => tree.archived).length ?? 0);
const orderedTrees = computed(() => talentTreeRows(snapshot.value?.trees.filter(tree => !!tree.archived === archiveOpen.value) ?? []));
const visibilityDefinition = computed(() => snapshot.value?.trees.find(tree => tree.id === visibilityTree.value));
function parentPath(tree: TalentTree) { const names: string[] = [], seen = new Set<string>(); let parent = tree.parentTreeId; while (parent && !seen.has(parent)) { seen.add(parent); const candidate = snapshot.value?.trees.find(tree => tree.id === parent); if (!candidate) break; names.unshift(candidate.name); parent = candidate.parentTreeId; } return names.join(' / '); }
const distributionName = computed(() => distribution.value === 'global' ? t('talents.global') : snapshot.value?.trees.find(tree => tree.id === distribution.value)?.name ?? '');
const visibilityName = computed(() => snapshot.value?.trees.find(tree => tree.id === visibilityTree.value)?.name ?? '');
const transfer = ref<InstanceType<typeof TalentTreeTransfer>>();
const editorOpen = ref(false), editing = ref<TalentTree>(), distribution = ref<string | null>(null), visibilityTree = ref<string | null>(null), deleting = ref<string | null>(null), affected = ref<NonNullable<TalentResult['resetRequired']>>([]);
function create() { const tree = newTalentTree(crypto.randomUUID()); tree.name = t('talents.newTree'); edit(tree); }
function edit(tree: TalentTree) { editing.value = JSON.parse(JSON.stringify(tree)); editorOpen.value = true; }
function setting(key: keyof TalentSettings, value: boolean | number) { void service.mutate({ op: 'settings', settings: { ...snapshot.value!.settings, [key]: value } }); }
function balance(player: TalentPlayer) { return distribution.value === 'global' ? player.global : player.trees[distribution.value!] ?? 0; }
function setBalance(targetUserId: string, points: number) { void service.mutate({ op: 'balance', targetUserId, points, ...(distribution.value !== 'global' ? { treeId: distribution.value! } : {}) }); }
function memberHasAccess(player: TalentPlayer, userId: string) { return !!visibilityDefinition.value && treeAccessible(visibilityDefinition.value, player, isHidden(userId)); }
function isHidden(id: string) { return snapshot.value?.hidden?.[visibilityTree.value!]?.includes(id) ?? false; }
function requestDelete(treeId: string) { affected.value = []; deleting.value = treeId; }
function setArchived(treeId: string, archived: boolean) { void service.mutate({ op: 'archive', treeId, archived }); }
async function remove(treeId: string, confirmReset: boolean) { const result = await service.mutate({ op: 'delete', treeId, confirmReset }); if (result?.resetRequired) { affected.value = result.resetRequired; deleting.value = treeId; } else if (result) deleting.value = null; }
</script>
<style scoped lang="scss" src="@/assets/styles/features/rooms/talents/room-talents-settings.scss"></style>
