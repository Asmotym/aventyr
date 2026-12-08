<template>
  <Teleport to=".room-chat-panel__room-panel-host" defer>
    <RoomSlidePanel v-model="open" :label="t('talents.editor')" :before-close="canClose" class="talents-ui talent-editor__panel">
      <v-card v-if="draft && service.state.snapshot?.canManage" class="talent-editor">
        <v-card-title class="talent-popup__heading talent-editor__heading"><span class="talent-popup__icon"><v-icon icon="mdi-vector-polyline" size="29" /></span><div><div class="talents-ui__eyebrow">{{ t('talents.design.builder') }}</div><h2>{{ t('talents.editor') }}</h2></div><span class="talent-editor__draft-status" :class="{ 'talent-editor__draft-status--dirty': dirty }"><i />{{ t(dirty ? 'talents.design.unsaved' : 'talents.design.draft') }}</span><AppCloseButton :disabled="service.state.busy || uploading" @click="close" /></v-card-title>
        <v-divider />
        <v-card-text class="talent-editor__body" :class="{ 'talent-editor__body--context': nodeDraft || subtreeDraft || selectedShape }">

          <v-defaults-provider :defaults="{ VTextField: { variant: 'outlined', density: 'comfortable' }, VTextarea: { variant: 'outlined', density: 'comfortable' }, VSwitch: { inset: true, color: 'primary', density: 'compact' } }">
            <div class="talent-editor__layout">
              <aside class="talent-editor__inspector">
                <v-tabs v-model="tab" density="comfortable" grow color="primary" class="talent-editor__inspector-tabs"><v-tab v-for="item in inspectorTabs" :key="item" :value="item"><v-icon :icon="inspectorIcons[item]" size="17" class="mr-1" />{{ t(item === 'shapes' ? 'talents.layers.tab' : 'talents.' + item) }}</v-tab></v-tabs>
                <div class="talent-editor__inspector-content">
                  <template v-if="tab === 'tree'">
                    <section class="talent-editor__inspector-section"><div class="talent-editor__inspector-heading"><v-icon icon="mdi-text-box-outline" /><h3>{{ t('talents.design.treeIdentity') }}</h3></div><v-text-field v-model="draft.name" :label="t('talents.name')" :maxlength="200" /><v-textarea v-model="draft.description" :label="t('talents.description')" rows="2" auto-grow :maxlength="10000" hide-details /><TalentAppearance :target="draft" :room-id="roomId" :uploading="uploading" class="mt-4" @upload="upload($event, draft)" /></section>
                    <section class="talent-editor__inspector-section"><div class="talent-editor__inspector-heading"><v-icon icon="mdi-file-tree-outline" /><h3>{{ t('talents.progression.organization') }}</h3></div><AppDropdown v-model="draft.parentTreeId" :items="parentTrees" item-title="name" item-value="id" :label="t('talents.progression.parentTree')" clearable /><p class="talent-editor__field-hint">{{ t('talents.progression.parentHint') }}</p><AppDropdown :model-value="draft.accessMode ?? 'available'" @update:model-value="draft.accessMode = $event" :items="accessModes" :label="t('talents.progression.accessMode')" class="mt-3" /><p class="talent-editor__field-hint">{{ t('talents.progression.accessHint') }}</p></section>
                    <section class="talent-editor__inspector-section"><div class="talent-editor__inspector-heading"><v-icon icon="mdi-circle-multiple-outline" /><h3>{{ t('talents.design.pointEconomy') }}</h3></div><AppDropdown v-model="draft.currency" :items="currencies" :label="t('talents.currency')" hide-details /><p class="talent-editor__field-hint">{{ t('talents.design.currencyHint') }}</p></section>
                    <v-expansion-panels v-model="inspectorSections" multiple variant="accordion" class="talent-editor__inspector-accordions">
                      <v-expansion-panel value="appearance"><v-expansion-panel-title><v-icon icon="mdi-palette-outline" size="18" class="mr-2" />{{ t('talents.design.appearance') }}</v-expansion-panel-title><v-expansion-panel-text>
                        <section class="talent-editor__appearance-section" :aria-label="t('talents.design.nodeAppearance')">
                          <h4 class="talent-editor__appearance-section-heading"><v-icon icon="mdi-star-four-points-outline" size="16" />{{ t('talents.design.nodeAppearance') }}</h4>
                          <div class="talents-ui__toggle-row"><div>{{ t('talents.options.iconsOnly') }}</div><v-switch v-model="draft.options.iconsOnly" :aria-label="t('talents.options.iconsOnly')" hide-details /></div>
                          <AppDropdown v-model="draft.options.levelPosition" :items="levelPositions" :label="t('talents.levelPosition')" hide-details class="mt-3" />
                        </section>
                        <section class="talent-editor__appearance-section" :aria-label="t('talents.design.connectionAppearance')">
                          <h4 class="talent-editor__appearance-section-heading"><v-icon icon="mdi-vector-polyline" size="16" />{{ t('talents.design.connectionAppearance') }}</h4>
                          <TalentConnectionStyles :line="draft.options.connectionStyle ?? 'rounded'" :arrow="draft.options.connectionArrow ?? 'triangle'" @update:line="draft.options.connectionStyle = $event" @update:arrow="draft.options.connectionArrow = $event" :line-label="t('talents.design.defaultConnectionStyle')" :arrow-label="t('talents.design.defaultArrowStyle')" show-labels stacked />
                          <p class="talent-editor__field-hint">{{ t('talents.design.connectionDefaultsHint') }}</p>
                        </section>
                      </v-expansion-panel-text></v-expansion-panel>
                      <v-expansion-panel value="rules"><v-expansion-panel-title><v-icon icon="mdi-shield-check-outline" size="18" class="mr-2" />{{ t('talents.design.playerOptions') }}</v-expansion-panel-title><v-expansion-panel-text><div v-for="key in ['allowRevert', 'allowRespec', 'selectSubtree'] as const" :key="key" class="talents-ui__toggle-row"><div>{{ t('talents.options.' + key) }}</div><v-switch v-model="draft.options[key]" :aria-label="t('talents.options.' + key)" hide-details /></div><template v-if="draft.options.selectSubtree"><div v-for="key in ['allowSpecializationRespec', 'refundSpecialization'] as const" :key="key" class="talents-ui__toggle-row"><div>{{ t('talents.options.' + key) }}</div><v-switch v-model="draft.options[key]" :aria-label="t('talents.options.' + key)" hide-details /></div></template></v-expansion-panel-text></v-expansion-panel>
                    </v-expansion-panels>
                  </template>
                  <template v-if="tab === 'subtrees'">
                    <div class="talent-editor__inspector-section"><div class="talent-editor__inspector-heading"><v-icon icon="mdi-layers-outline" /><h3>{{ t('talents.subtrees') }}</h3><v-chip size="x-small" variant="tonal">{{ draft.subtrees.length }}</v-chip></div><p class="talent-editor__field-hint">{{ t('talents.design.subtreeHint') }}</p><v-btn prepend-icon="mdi-plus" color="primary" variant="tonal" block class="mt-3" @click="addSubtree">{{ t('talents.addSubtree') }}</v-btn></div>
                    <div class="talent-editor__subtree-list"><button v-for="subtree in draft.subtrees" :key="subtree.id" type="button" class="talent-editor__subtree-list-item" @click="editSubtree(subtree.id)"><v-icon :icon="subtree.icon || 'mdi-layers-outline'" size="20" /><span><strong>{{ subtree.name }}</strong><small>{{ t('talents.design.talentCount', draft.nodes.filter(node => node.subtreeId === subtree.id).length) }}</small></span><v-icon icon="mdi-pencil-outline" size="16" /></button></div>
                  </template>
                  <template v-if="tab === 'shapes'">
                    <TalentDecorationStack v-model="shapeStack" :shapes="draft.decorations ?? []"
                      :selected-layer="selectedLayerId" :selected-shape="selectedShapeId"
                      @select-layer="selectLayer" @edit-shape="editShape" @remove-layer="clearRemovedLayer">
                      <template #header="{ addLayer, canAddLayer }">
                        <section class="talent-editor__inspector-section">
                          <div class="talent-editor__inspector-heading">
                            <v-icon icon="mdi-layers-outline" />
                            <h3>{{ t('talents.layers.heading') }}</h3>
                          </div>
                          <p class="talent-editor__field-hint">{{ t('talents.design.shapesHint') }}</p>
                          <v-btn color="primary" variant="tonal" prepend-icon="mdi-plus" block class="mt-3"
                            :disabled="(draft.decorations?.length ?? 0) >= 101" @click="addShape()">{{ t('talents.design.addShape') }}</v-btn>
                          <v-btn block variant="tonal" prepend-icon="mdi-layers-plus" class="mt-2"
                            :disabled="!canAddLayer" @click="addLayer">{{ t('talents.layers.add') }}</v-btn>
                        </section>
                      </template>
                    </TalentDecorationStack>
                  </template>
                </div>
              </aside>
              <main class="talent-editor__graph"><TalentCanvas :tree="previewTree!" :selected-layer="selectedLayerId" @move-layer="moveLayer" :room-id="roomId" editable :selected="selected" :region-id="selectRegion" @region="setRegion" @select="selected = $event" @edit-node="editNode" @edit-subtree="editSubtree" @move-subtree="moveSubtree" @resize-subtree="resizeSubtree" @connect="connectNodes" @disconnect="disconnectNodes" @style-connection="styleConnection" @arrow-connection="arrowConnection" @subtree-drag-start="startSubtreeMove" @subtree-drag-end="endSubtreeMove" @move="moveNode" @create="addNode" @create-decoration="addShape" @edit-decoration="editShape" @move-decoration="moveShape" @resize-decoration="resizeShape"><template #toolbar-actions><v-btn v-if="selectedNode" icon="mdi-pencil-outline" variant="text" size="small" :aria-label="t('talents.design.editTalent')" :title="t('talents.design.editTalent')" @click="editNode(selectedNode.id)" /><v-btn prepend-icon="mdi-plus" color="primary" variant="tonal" size="small" @click="addNode()">{{ t('talents.addNode') }}</v-btn></template>
              </TalentCanvas></main>
            </div>
          </v-defaults-provider>
      <RoomSlidePanel class="talent-editor__context-panel" :model-value="!!nodeDraft" :label="t('talents.design.editTalent')" width="480px" :modal="false" :before-close="canCloseContext" @update:model-value="!$event && closeContext()">
        <v-card v-if="nodeDraft" class="talents-ui talent-editor__context-editor"><v-card-title class="talent-popup__heading"><span class="talent-popup__icon talent-editor__node-appearance-icon" :style="talentColorStyle(nodeDraft.color)"><v-icon :icon="nodeDraft.icon || 'mdi-star-four-points-outline'" size="30" /></span><div><div class="talents-ui__eyebrow">{{ draft?.name }}</div><h2>{{ t('talents.design.editTalent') }}</h2></div><AppCloseButton :disabled="uploading" @click="closeContext" /></v-card-title><v-divider /><v-card-text class="talent-popup__body"><v-defaults-provider :defaults="formDefaults"><div v-if="draft" class="talent-editor__context-fields">
                      <section class="talent-editor__inspector-section"><div class="talent-editor__inspector-heading"><v-icon icon="mdi-star-four-points-outline" /><h3>{{ t('talents.design.talentIdentity') }}</h3><v-chip size="x-small" variant="tonal">{{ nodeDraft.levels.length }} {{ t('talents.design.ranks') }}</v-chip></div><v-text-field v-model="nodeDraft.name" :label="t('talents.name')" :maxlength="200" /><v-textarea v-model="nodeDraft.description" :label="t('talents.description')" :maxlength="10000" rows="2" auto-grow hide-details /><div class="talent-editor__category-picker" role="group" :aria-label="t('talents.progression.category')"><v-btn v-for="kind in ['passive', 'active'] as const" :key="kind" :prepend-icon="kind === 'active' ? 'mdi-lightning-bolt' : 'mdi-shield-outline'" :variant="(nodeDraft.category ?? 'passive') === kind ? 'tonal' : 'text'" :color="(nodeDraft.category ?? 'passive') === kind ? 'primary' : undefined" :aria-pressed="(nodeDraft.category ?? 'passive') === kind" size="small" @click="nodeDraft.category = kind">{{ t('talents.progression.' + kind) }}</v-btn></div></section>
                      <v-expansion-panels v-model="contextSections" multiple variant="accordion" class="talent-editor__inspector-accordions">
                        <v-expansion-panel value="appearance"><v-expansion-panel-title><v-icon icon="mdi-palette-outline" size="18" class="mr-2" />{{ t('talents.design.appearance') }}</v-expansion-panel-title><v-expansion-panel-text><TalentAppearance :target="nodeDraft" :room-id="roomId" :uploading="uploading" @upload="upload($event, nodeDraft)" /><div class="talent-editor__shape-setting-label mt-5">{{ t('talents.design.shapeColor') }}</div><TalentColorPicker :model-value="nodeDraft.color ?? 'primary'" @update:model-value="nodeDraft.color = $event" /></v-expansion-panel-text></v-expansion-panel>
                        <v-expansion-panel value="connections"><v-expansion-panel-title><v-icon icon="mdi-source-branch" size="18" class="mr-2" />{{ t('talents.design.connections') }}</v-expansion-panel-title><v-expansion-panel-text><AppDropdown v-model="nodeParents" :items="draft.nodes.filter(n => n.id !== nodeDraft?.id)" item-title="name" item-value="id" multiple chips :label="t('talents.parents')" /><AppDropdown v-model="nodeDraft.parentMode" :items="modes" :label="t('talents.parentMode')" hide-details /></v-expansion-panel-text></v-expansion-panel>
                        <v-expansion-panel value="tree-link"><v-expansion-panel-title><v-icon icon="mdi-link-variant" size="18" class="mr-2" />{{ t('talents.progression.treeConnection') }}</v-expansion-panel-title><v-expansion-panel-text><AppDropdown v-model="nodeDraft.linkedTreeId" :items="linkTrees" item-title="name" item-value="id" :label="t('talents.progression.unlockTree')" clearable /><p class="talent-editor__field-hint">{{ t('talents.progression.unlockHint') }}</p></v-expansion-panel-text></v-expansion-panel>
                        <v-expansion-panel value="conditions"><v-expansion-panel-title><v-icon icon="mdi-shield-key-outline" size="18" class="mr-2" />{{ t('talents.conditions') }}</v-expansion-panel-title><v-expansion-panel-text><v-text-field :model-value="nodeDraft.cost ?? 1" @update:model-value="nodeDraft.cost = Number($event)" type="number" min="0" max="1000000" :label="t('talents.progression.nodeCost')" /><v-switch v-model="nodeDraft.autoUnlock" :label="t('talents.progression.autoUnlock')" :aria-label="t('talents.progression.autoUnlock')" hide-details /><p class="talent-editor__field-hint">{{ t(nodeDraft.autoUnlock ? 'talents.progression.autoUnlockHint' : 'talents.progression.costHint') }}</p><TalentConditions v-model="nodeDraft.conditions" :tree="nodeConditionTree" :label="t('talents.conditions')" /><TalentConditions v-model="nodeDraft.hide" :tree="nodeConditionTree" :label="t('talents.hideConditions')" /></v-expansion-panel-text></v-expansion-panel>
                        <v-expansion-panel value="ranks"><v-expansion-panel-title><v-icon icon="mdi-stairs-up" size="18" class="mr-2" />{{ t('talents.design.ranks') }}<v-chip size="x-small" variant="tonal" class="ml-2">{{ nodeDraft.levels.length }}</v-chip></v-expansion-panel-title><v-expansion-panel-text><fieldset v-for="(level, index) in nodeDraft.levels" :key="level.id" class="talent-editor__level-editor"><legend>{{ t('talents.level') }} {{ index + 1 }}</legend><v-text-field v-model="level.name" :label="t('talents.design.rankName')" :maxlength="200" /><v-textarea v-model="level.description" :label="t('talents.design.rankDescription')" :maxlength="10000" rows="2" auto-grow /><v-switch :model-value="level.cost !== undefined" :label="t('talents.progression.overrideCost')" :aria-label="t('talents.progression.overrideCost')" hide-details @update:model-value="setRankCostOverride(level, !!$event)" /><v-text-field v-if="level.cost !== undefined" v-model.number="level.cost" type="number" min="0" max="1000000" :label="t('talents.progression.rankCost')" /><p v-else class="talent-editor__field-hint">{{ t('talents.progression.inheritedCost', { cost: nodeDraft.cost ?? 1 }) }}</p><TalentConditions v-model="level.conditions" :tree="nodeConditionTree" :label="t('talents.conditions')" /><v-btn v-if="nodeDraft.levels.length > 1" size="x-small" color="error" variant="text" prepend-icon="mdi-minus" @click="nodeDraft.levels.splice(index, 1)">{{ t('talents.delete') }}</v-btn></fieldset><v-btn size="small" color="primary" variant="tonal" prepend-icon="mdi-plus" class="mt-3" @click="nodeDraft.levels.push({ id: uid(), name: '', description: '', conditions: emptyConditions() })">{{ t('talents.addLevel') }}</v-btn></v-expansion-panel-text></v-expansion-panel>
                        <v-expansion-panel value="position"><v-expansion-panel-title><v-icon icon="mdi-cursor-move" size="18" class="mr-2" />{{ t('talents.design.position') }}</v-expansion-panel-title><v-expansion-panel-text><div class="talent-editor__coordinate-row"><v-text-field v-model.number="nodeDraft.x" type="number" label="X" hide-details /><v-text-field v-model.number="nodeDraft.y" type="number" label="Y" hide-details /></div></v-expansion-panel-text></v-expansion-panel>
                      </v-expansion-panels>

        </div></v-defaults-provider></v-card-text><v-card-actions class="talent-popup__footer"><v-btn v-if="!nodeIsNew" color="error" variant="text" prepend-icon="mdi-delete-outline" :disabled="uploading" @click="deleteNode(nodeDraft.id)">{{ t('talents.deleteNode') }}</v-btn><v-spacer /><v-btn variant="text" :disabled="uploading" @click="closeContext">{{ t('common.cancel') }}</v-btn><v-btn color="primary" variant="flat" prepend-icon="mdi-check" :disabled="uploading || !nodeDraft.name.trim()" @click="applyNode">{{ t('talents.design.applyToTree') }}</v-btn></v-card-actions></v-card>
      </RoomSlidePanel>
      <RoomSlidePanel class="talent-editor__context-panel" :model-value="!!subtreeDraft" :label="t('talents.design.editSubtree')" width="480px" :modal="false" :before-close="canCloseContext" @update:model-value="!$event && closeContext()">
        <v-card v-if="subtreeDraft" class="talents-ui talent-editor__context-editor"><v-card-title class="talent-popup__heading"><span class="talent-popup__icon"><v-icon :icon="subtreeDraft.icon || 'mdi-layers-outline'" size="30" /></span><div><div class="talents-ui__eyebrow">{{ draft?.name }}</div><h2>{{ t('talents.design.editSubtree') }}</h2></div><AppCloseButton :disabled="uploading" @click="closeContext" /></v-card-title><v-divider /><v-card-text class="talent-popup__body"><v-defaults-provider :defaults="formDefaults"><div v-if="draft" class="talent-editor__context-fields">
<v-text-field v-model="subtreeDraft.name" :label="t('talents.name')" :maxlength="200" /><v-textarea v-model="subtreeDraft.description" :label="t('talents.description')" :maxlength="10000" rows="2" auto-grow /><TalentAppearance :target="subtreeDraft" :room-id="roomId" :uploading="uploading" class="mb-4" @upload="upload($event, subtreeDraft)" /><v-text-field v-model.number="subtreeDraft.maxPoints" type="number" min="0" :label="t('talents.maxPoints')" /><template><div class="talent-editor__coordinate-row"><v-text-field v-model.number="subtreeDraft.width" type="number" min="80" :label="t('talents.width')" /><v-text-field v-model.number="subtreeDraft.height" type="number" min="80" :label="t('talents.height')" /></div><v-btn size="small" variant="tonal" color="primary" prepend-icon="mdi-vector-square" :disabled="uploading" @click="drawSubtreeRegion">{{ t('talents.drawRegion') }}</v-btn></template><v-btn v-if="!subtreeIsNew" color="error" variant="text" size="small" prepend-icon="mdi-delete-outline" class="mt-3" :disabled="uploading" @click="deleteSubtree(subtreeDraft.id)">{{ t('talents.delete') }}</v-btn>
        </div></v-defaults-provider></v-card-text><v-card-actions class="talent-popup__footer"><v-spacer /><v-btn variant="text" :disabled="uploading" @click="closeContext">{{ t('common.cancel') }}</v-btn><v-btn color="primary" variant="flat" prepend-icon="mdi-check" :disabled="uploading || !subtreeDraft.name.trim()" @click="applySubtree">{{ t('talents.design.applyToTree') }}</v-btn></v-card-actions></v-card>
      </RoomSlidePanel>
      <RoomSlidePanel class="talent-editor__context-panel" :model-value="!!selectedShape" :label="t('talents.design.editShape')" width="480px" :modal="false" :before-close="canCloseContext" @update:model-value="!$event && closeContext()">
        <v-card v-if="selectedShape" class="talents-ui talent-editor__context-editor"><v-card-title class="talent-popup__heading"><span class="talent-popup__icon"><v-icon icon="mdi-shape-outline" size="30" /></span><div><div class="talents-ui__eyebrow">{{ draft?.name }}</div><h2>{{ t('talents.design.editShape') }}</h2></div><AppCloseButton @click="closeContext" /></v-card-title><v-divider /><v-card-text class="talent-popup__body"><v-defaults-provider :defaults="formDefaults"><div class="talent-editor__context-fields">
                    <div class="talent-editor__shape-fields talent-shape-fields">
                      <section class="talent-editor__inspector-section">
                        <v-text-field
                          v-model="selectedShape.name"
                          :label="t('talents.design.shapeName')"
                          :hint="t('talents.design.shapeNameHint')"
                          :maxlength="200" persistent-hint
                        />
                        <v-textarea v-model="selectedShape.text" :label="t('talents.design.shapeText')" rows="3" auto-grow :maxlength="4000" />
                        <div class="talent-editor__shape-setting-label">{{ t('talents.design.textFormatting') }}</div>
                        <div class="talent-editor__shape-type-picker shape-format-picker" role="group" :aria-label="t('talents.design.textFormatting')"><v-btn v-for="format in shapeFormats" :key="format.value" :icon="format.icon" :variant="selectedShape[format.value] ? 'tonal' : 'text'" :color="selectedShape[format.value] ? 'primary' : undefined" size="small" :title="format.title" :aria-label="format.title" :aria-pressed="!!selectedShape[format.value]" @click="selectedShape[format.value] = !selectedShape[format.value]" /></div>
                      </section>
                      <v-expansion-panels v-model="shapeSections" multiple variant="accordion" class="talent-editor__inspector-accordions">
                        <v-expansion-panel value="shape">
                          <v-expansion-panel-title>
                            <v-icon icon="mdi-shape-outline" size="18" class="mr-2" />{{ t('talents.design.shapeType') }}
                          </v-expansion-panel-title>
                          <v-expansion-panel-text>
                            <div class="talent-editor__shape-type-picker" role="group" :aria-label="t('talents.design.shapeType')"><v-btn v-for="type in shapeTypes" :key="type.value" :icon="type.icon" :variant="selectedShape.shape === type.value ? 'tonal' : 'text'" :color="selectedShape.shape === type.value ? 'primary' : undefined" size="small" :title="type.title" :aria-label="type.title" :aria-pressed="selectedShape.shape === type.value" @click="selectShapeType(type.value)" /></div>
                            <v-switch
                              v-model="selectedShape.centerLines"
                              :label="t('talents.design.centerLines')"
                              :aria-label="t('talents.design.centerLines')"
                              hide-details
                            />
                            <div class="talent-editor__shape-setting-label">{{ t('talents.design.shapeTransform') }}</div>
                            <div class="talent-editor__shape-type-picker" role="group" :aria-label="t('talents.design.shapeTransform')">
                              <v-btn v-for="flip in shapeFlips" :key="flip.value" :icon="flip.icon" :variant="selectedShape[flip.value] ? 'tonal' : 'text'" :color="selectedShape[flip.value] ? 'primary' : undefined" size="small" :title="t('talents.design.' + flip.value)" :aria-label="t('talents.design.' + flip.value)" :aria-pressed="!!selectedShape[flip.value]" @click="selectedShape[flip.value] = !selectedShape[flip.value]" />
                              <v-btn icon="mdi-rotate-left" variant="text" size="small" :title="t('talents.design.rotateLeft')" :aria-label="t('talents.design.rotateLeft')" @click="rotateShape(-90)" />
                              <v-btn icon="mdi-rotate-right" variant="text" size="small" :title="t('talents.design.rotateRight')" :aria-label="t('talents.design.rotateRight')" @click="rotateShape(90)" />
                              <v-btn icon="mdi-restore" variant="text" size="small" :title="t('talents.design.resetTransform')" :aria-label="t('talents.design.resetTransform')" @click="Object.assign(selectedShape, { rotation: 0, flipX: false, flipY: false })" />
                            </div>
                            <div class="talent-editor__shape-size-heading"><span>{{ t('talents.design.rotation') }}</span><output>{{ Number((selectedShape.rotation ?? 0).toFixed(2)) }}°</output></div>
                            <v-slider :model-value="selectedShape.rotation ?? 0" :min="0" :max="359" :step="1" :name="t('talents.design.rotation')" thumb-label color="primary" hide-details class="talent-editor__shape-size-slider" @update:model-value="setShapeRotation" />
                            <div class="talent-editor__coordinate-row"><v-text-field v-model.number="selectedShape.width" @update:model-value="selectedShape.shape === 'circle' && (selectedShape.height = Number($event))" type="number" min="24" max="5000" :label="t('talents.width')" /><v-text-field v-model.number="selectedShape.height" :disabled="selectedShape.shape === 'circle'" type="number" min="24" max="5000" :label="t('talents.height')" /></div>
                          </v-expansion-panel-text>
                        </v-expansion-panel>
                        <v-expansion-panel value="appearance">
                          <v-expansion-panel-title>
                            <v-icon icon="mdi-palette-outline" size="18" class="mr-2" />{{ t('talents.design.appearance') }}
                          </v-expansion-panel-title>
                          <v-expansion-panel-text>
                            <div class="talent-editor__shape-setting-label">{{ t('talents.design.shapeColor') }}</div>
                            <TalentColorPicker v-model="selectedShape.color" v-model:custom-color="selectedShape.customColor" allow-custom />
                            <div class="talent-editor__shape-size-heading">
                              <span>{{ t('talents.design.shapeBackgroundOpacity') }}</span>
                              <output>{{ selectedShape.backgroundOpacity ?? TALENT_SHAPE_DEFAULT_BACKGROUND_OPACITY }}%</output>
                            </div>
                            <v-slider
                              :model-value="selectedShape.backgroundOpacity ?? TALENT_SHAPE_DEFAULT_BACKGROUND_OPACITY"
                              :min="0" :max="100" :step="1" :name="t('talents.design.shapeBackgroundOpacity')"
                              thumb-label color="primary" hide-details class="talent-editor__shape-size-slider"
                              @update:model-value="selectedShape.backgroundOpacity = $event"
                            />
                            <div class="talent-editor__shape-size-heading"><span>{{ t('talents.design.shapeFontSize') }}</span><output>{{ selectedShape.fontSize }} px</output></div><v-slider v-model="selectedShape.fontSize" :min="10" :max="48" :step="1" :name="t('talents.design.shapeFontSize')" thumb-label color="primary" hide-details class="talent-editor__shape-size-slider" />
                          </v-expansion-panel-text>
                        </v-expansion-panel>
                      </v-expansion-panels>
                    </div>
        </div></v-defaults-provider></v-card-text><v-card-actions class="talent-popup__footer"><v-btn color="error" variant="text" prepend-icon="mdi-delete-outline" @click="deleteShape(selectedShape.id)">{{ t('talents.design.deleteShape') }}</v-btn><v-spacer /><v-btn variant="text" @click="closeContext">{{ t('common.cancel') }}</v-btn><v-btn color="primary" variant="flat" prepend-icon="mdi-check" @click="applyShape">{{ t('talents.design.applyToTree') }}</v-btn></v-card-actions></v-card>
      </RoomSlidePanel>
        </v-card-text>
        <v-card-actions class="talent-popup__footer talent-editor__footer"><span class="talent-editor__summary"><v-icon icon="mdi-star-four-points-outline" size="15" />{{ t('talents.design.talentCount', draft.nodes.length) }}<span>·</span>{{ t('talents.design.subtreeCount', draft.subtrees.length) }}</span><v-spacer /><v-btn variant="text" :disabled="service.state.busy || uploading" @click="close">{{ t('common.cancel') }}</v-btn><v-btn color="primary" variant="tonal" prepend-icon="mdi-check" :loading="service.state.busy" :disabled="service.state.busy || uploading || !!nodeDraft || !!subtreeDraft || !!selectedShape" :title="nodeDraft || subtreeDraft || selectedShape ? t('talents.design.finishSidebar') : undefined" @click="save(false, false)">{{ t('common.save') }}</v-btn><v-btn color="primary" variant="flat" prepend-icon="mdi-check" :loading="service.state.busy" :disabled="service.state.busy || uploading || !!nodeDraft || !!subtreeDraft || !!selectedShape" :title="nodeDraft || subtreeDraft || selectedShape ? t('talents.design.finishSidebar') : undefined" @click="save(false, true)">{{ t('talents.design.saveAndClose') }}</v-btn></v-card-actions>
      </v-card>
      <v-dialog v-model="resetDialog" max-width="560" :aria-label="t('talents.resetBuilds')"><v-card class="talents-ui talent-popup"><v-card-title class="talent-popup__heading"><span class="talent-popup__icon"><v-icon icon="mdi-restore" size="28" /></span><div><h2>{{ t('talents.resetBuilds') }}</h2></div></v-card-title><v-card-text class="talent-popup__body"><p class="text-body-2 mb-4">{{ t('talents.resetWarning') }}</p><div v-for="member in resetMembers" :key="member.userId" class="talent-editor__refund-row"><strong>{{ member.name }}</strong><span>{{ member.global }} {{ t('talents.global') }} · {{ member.tree }} {{ t('talents.treePoints') }}</span></div></v-card-text><v-card-actions class="talent-popup__footer"><v-spacer /><v-btn @click="resetDialog = false">{{ t('common.cancel') }}</v-btn><v-btn color="error" variant="flat" :loading="service.state.busy" @click="save(true)">{{ t('talents.confirmReset') }}</v-btn></v-card-actions></v-card></v-dialog>
    </RoomSlidePanel>
  </Teleport>
</template>
<script setup lang="ts">
import { useErrorNotifications } from '@/shared/composables/useErrorNotifications';
import AppCloseButton from '@/shared/ui/AppCloseButton.vue';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { talentRoom, talentImageRequest } from '@/features/rooms/services/talents.service';
import { validateTalentTree, validateTalentCatalog, talentConnectionError, decorationStack } from '@shared/rooms/talents';
import { emptyConditions, TALENT_SHAPE_DEFAULT_BACKGROUND_OPACITY, type TalentTree, type TalentDecoration, type TalentRank, type TalentConnectorSide, type TalentConnectionStyle, type TalentArrowStyle, type TalentNode, type TalentIcon, type TalentSubtree, type TalentResult } from '@shared/rooms/talents.types';
import RoomSlidePanel from '@/features/rooms/components/RoomSlidePanel.component.vue';
import TalentDecorationStack from './TalentDecorationStack.component.vue';
import TalentCanvas from '@/features/rooms/components/talents/TalentCanvas.component.vue';
import TalentConditions from '@/features/rooms/components/talents/TalentConditions.component.vue';
import AppDropdown from '@/shared/ui/AppDropdown.component.vue';
import TalentAppearance from '@/features/rooms/components/talents/TalentAppearance.component.vue';
import TalentColorPicker from '@/features/rooms/components/talents/TalentColorPicker.component.vue';
import { talentColorStyle } from '@/features/rooms/components/talents/talent-colors';
import TalentConnectionStyles from '@/features/rooms/components/talents/TalentConnectionStyles.component.vue';
import '@/assets/styles/features/rooms/talents/talent-ui.scss';
const props = defineProps<{ roomId: string; userId: string; tree: TalentTree }>();
const open = defineModel<boolean>({ default: false });
const { t } = useI18n(); const service = talentRoom(props.roomId, props.userId);
const uploading = ref(false);
const baseRevision = ref(service.state.snapshot?.revision ?? 0);
const draft = ref<TalentTree>(), original = ref(''), localError = ref(''), tab = ref('tree'), selected = ref<string | null>(null), selectRegion = ref<string | null>(null);
const resetDialog = ref(false), resetMembers = ref<NonNullable<TalentResult['resetRequired']>>([]);
const inspectorSections = ref<string[]>(['connections']);
const contextSections = ref<string[]>(['connections']);
const shapeSections = ref<string[]>(['shape']);
const dirty = computed(() => JSON.stringify(draft.value) !== original.value);
const selectedLayerId = ref<string | null>(null);
const shapeStack = computed({
  get: () => draft.value ? decorationStack(draft.value) : [],
  set: stack => { if (draft.value) draft.value.decorationStack = stack; },
});
watch(tab, value => { if (value !== 'shapes') selectedLayerId.value = null; });
function selectLayer(id: string) {
  if (prepareContext()) selectedLayerId.value = id;
}
function clearRemovedLayer(id: string) {
  if (selectedLayerId.value === id) selectedLayerId.value = null;
}
function moveLayer(positions: { id: string; x: number; y: number }[]) {
  const members = new Map(positions.map(point => [point.id, point]));
  for (const shape of draft.value?.decorations ?? []) {
    const point = members.get(shape.id);
    if (point) { shape.x = point.x; shape.y = point.y; }
  }
}
const selectedShapeId = ref<string | null>(null);
const selectedShape = ref<TalentDecoration | null>(null);
const previewTree = computed(() => {
  if (!draft.value || !selectedShape.value) return draft.value;
  return { ...draft.value, decorations: (draft.value.decorations ?? []).map(shape => shape.id === selectedShape.value!.id ? selectedShape.value! : shape) };
});
const shapeFormats = computed(() => ([{ value: 'bold', icon: 'mdi-format-bold' }, { value: 'italic', icon: 'mdi-format-italic' }, { value: 'underline', icon: 'mdi-format-underline' }, { value: 'strikethrough', icon: 'mdi-format-strikethrough' }] as const).map(format => ({ ...format, title: t('talents.design.' + format.value) })));
const shapeTypes = computed(() => ([{ value: 'rectangle', icon: 'mdi-rectangle-outline' }, { value: 'rounded', icon: 'mdi-square-rounded-outline' }, { value: 'ellipse', icon: 'mdi-ellipse-outline' }, { value: 'diamond', icon: 'mdi-rhombus-outline' }, { value: 'circle', icon: 'mdi-circle-outline' }, { value: 'triangle', icon: 'mdi-triangle-outline' }, { value: 'hexagon', icon: 'mdi-hexagon-outline' }, { value: 'octagon', icon: 'mdi-octagon-outline' }, { value: 'pentagon', icon: 'mdi-pentagon-outline' }, { value: 'star', icon: 'mdi-star-outline' }] as const).map(type => ({ ...type, title: t('talents.design.shapeTypes.' + type.value) })));

const linkTrees = computed(() => service.state.snapshot?.trees.filter(tree => tree.id !== draft.value?.id) ?? []);
const parentTrees = computed(() => linkTrees.value.filter(tree => { if (!draft.value) return false; try { validateTalentCatalog([...(service.state.snapshot?.trees ?? []).filter(tree => tree.id !== draft.value!.id), { ...draft.value, parentTreeId: tree.id }]); return true; } catch { return false; } }));
const accessModes = computed(() => ['available', 'restricted'].map(value => ({ value, title: t('talents.progression.accessModes.' + value) })));
function setRankCostOverride(rank: TalentRank, enabled: boolean) { if (enabled) rank.cost = nodeDraft.value?.cost ?? 1; else delete rank.cost; }
const inspectorTabs = ['tree', 'subtrees', 'shapes'] as const;
const formDefaults = { VTextField: { variant: 'outlined', density: 'comfortable' }, VTextarea: { variant: 'outlined', density: 'comfortable' }, VSwitch: { inset: true, color: 'primary', density: 'compact' } };
const nodeDraft = ref<TalentNode | null>(null), nodeParents = ref<string[]>([]), nodeIsNew = ref(false);
const subtreeDraft = ref<TalentSubtree | null>(null), subtreeIsNew = ref(false);
const movingSubtree = ref<string | null>(null);
const contextBaseline = ref('');
const contextDirty = computed(() => JSON.stringify(nodeDraft.value ? [nodeDraft.value, nodeParents.value] : subtreeDraft.value ?? selectedShape.value) !== contextBaseline.value && !!(nodeDraft.value || subtreeDraft.value || selectedShape.value));
let subtreeMoveBaseline: TalentTree | null = null;
const nodeConditionTree = computed(() => ({ ...draft.value!, nodes: nodeDraft.value ? [...draft.value!.nodes.filter(node => node.id !== nodeDraft.value!.id), nodeDraft.value] : draft.value!.nodes }));
const inspectorIcons = { tree: 'mdi-file-tree-outline', node: 'mdi-star-four-points-outline', subtrees: 'mdi-layers-outline', shapes: 'mdi-shape-outline' };
const currencies = computed(() => ['global', 'tree', 'both'].map(value => ({ value, title: t('talents.currencies.' + value) })));
const modes = computed(() => ['all', 'any'].map(value => ({ value, title: t('talents.' + value) })));
const levelPositions = computed(() => ['top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right'].map(value => ({ value, title: t('talents.positions.' + value) })));
watch(() => [props.tree, open.value] as const, ([tree, isOpen]) => { if (!isOpen) return; initialize(tree); }, { immediate: true });
function initialize(tree: TalentTree) { selectedLayerId.value = null; draft.value = JSON.parse(JSON.stringify(tree)); original.value = JSON.stringify(tree); baseRevision.value = service.state.snapshot?.revision ?? 0; selected.value = null; selectedShapeId.value = null; selectedShape.value = null; tab.value = 'tree'; localError.value = ''; nodeDraft.value = null; subtreeDraft.value = null; }
watch(() => service.state.snapshot?.canManage, canManage => { if (!canManage) open.value = false; });
const selectedNode = computed(() => draft.value?.nodes.find(n => n.id === selected.value));
function uid() { return crypto.randomUUID(); }
function canClose() { return !service.state.busy && !uploading.value && ((JSON.stringify(draft.value) === original.value && !contextDirty.value) || window.confirm(t('talents.discard'))); }
function close() { if (canClose()) open.value = false; }
function makeNode(): TalentNode { const tree = draft.value!; return { id: uid(), name: t('talents.newNode'), description: '', cost: 1, category: 'passive', linkedTreeId: null, icon: 'mdi-star-four-points', imageId: null, subtreeId: tree.subtrees[0]?.id ?? null, x: 100, y: 100 + tree.nodes.length * 100, parentMode: 'all', conditions: emptyConditions(), hide: emptyConditions(), levels: [{ id: uid(), name: '', description: '', conditions: emptyConditions() }] }; }
function canCloseContext() { return !uploading.value; }
function closeContext() { if (!canCloseContext()) return; nodeDraft.value = null; subtreeDraft.value = null; selectedShape.value = null; selectedShapeId.value = null; }
function prepareContext() { if (uploading.value || (contextDirty.value && !window.confirm(t('talents.discard')))) return false; closeContext(); return true; }
const shapeFlips = [{ value: 'flipX', icon: 'mdi-flip-horizontal' }, { value: 'flipY', icon: 'mdi-flip-vertical' }] as const;
function setShapeRotation(angle: number) {
  if (selectedShape.value && Number.isFinite(angle)) selectedShape.value.rotation = ((angle % 360) + 360) % 360;
}
function rotateShape(angle: number) { setShapeRotation((selectedShape.value?.rotation ?? 0) + angle); }
function selectShapeType(type: TalentDecoration['shape']) {
  if (!selectedShape.value) return;
  selectedShape.value.shape = type;
  if (type === 'circle') selectedShape.value.height = selectedShape.value.width;
}
function addShape(point?: { x: number; y: number }) {
  if (!prepareContext() || (draft.value!.decorations?.length ?? 0) >= 101) return;
  const shape: TalentDecoration = { id: uid(), shape: 'rounded', text: '', color: 'primary', fontSize: 16, x: Math.round(((point?.x ?? 160) - 120) / 20) * 20, y: Math.round(((point?.y ?? 160) - 60) / 20) * 20, width: 240, height: 120 };
  (draft.value!.decorations ??= []).push(shape);
  if (draft.value!.decorationStack) shapeStack.value = [{ type: 'shape', id: shape.id }, ...shapeStack.value];
  openShape(shape);
}
function openShape(shape: TalentDecoration) { shapeSections.value = ['shape']; selectedLayerId.value = null; selectedShape.value = JSON.parse(JSON.stringify(shape)); selectedShapeId.value = shape.id; tab.value = 'shapes'; contextBaseline.value = JSON.stringify(selectedShape.value); }
function editShape(id: string) { if (!prepareContext()) return; const shape = draft.value?.decorations?.find(shape => shape.id === id); if (shape) openShape(shape); }
function applyShape() {
  if (!selectedShape.value || !draft.value) return;
  const shape = JSON.parse(JSON.stringify(selectedShape.value)) as TalentDecoration;
  const name = shape.name?.trim();
  if (name) shape.name = name;
  else delete shape.name;
  if (shape.shape !== 'freeForm') delete shape.geometry;
  const index = draft.value.decorations!.findIndex(existing => existing.id === shape.id);
  if (index >= 0) draft.value.decorations![index] = shape;
  closeContext();
}
function moveShape(id: string, x: number, y: number) { const shape = draft.value?.decorations?.find(shape => shape.id === id); if (shape) { shape.x = x; shape.y = y; } if (selectedShape.value?.id === id) { selectedShape.value.x = x; selectedShape.value.y = y; const baseline = JSON.parse(contextBaseline.value); Object.assign(baseline, { x, y }); contextBaseline.value = JSON.stringify(baseline); } }
function resizeShape(id: string, width: number, height: number) { const shape = draft.value?.decorations?.find(shape => shape.id === id); if (shape) { shape.width = width; shape.height = height; } if (selectedShape.value?.id === id) { selectedShape.value.width = width; selectedShape.value.height = height; const baseline = JSON.parse(contextBaseline.value); Object.assign(baseline, { width, height }); contextBaseline.value = JSON.stringify(baseline); } }
function deleteShape(id: string) {
  if (!draft.value) return;
  draft.value.decorations = draft.value.decorations?.filter(shape => shape.id !== id);
  if (draft.value.decorationStack) {
    shapeStack.value = shapeStack.value.filter(entry => entry.type !== 'shape' || entry.id !== id)
      .map(entry => entry.type === 'layer' ? { ...entry, shapeIds: entry.shapeIds.filter(shapeId => shapeId !== id) } : entry);
  }
  closeContext();
}
function addNode(point?: { x: number; y: number }) { if (!prepareContext()) return; nodeIsNew.value = true; nodeParents.value = []; nodeDraft.value = makeNode(); if (point) { nodeDraft.value.x = Math.round(point.x - 32); nodeDraft.value.y = Math.round(point.y - 32); nodeDraft.value.subtreeId = draft.value!.subtrees.find(region => point.x >= region.x && point.x <= region.x + region.width && point.y >= region.y && point.y <= region.y + region.height)?.id ?? null; } contextBaseline.value = JSON.stringify([nodeDraft.value, nodeParents.value]); }
function editNode(id: string) { if (!prepareContext()) return; const node = draft.value?.nodes.find(node => node.id === id); if (!node) return; selected.value = id; nodeIsNew.value = false; nodeParents.value = draft.value!.edges.filter(edge => edge.child === id).map(edge => edge.parent); nodeDraft.value = JSON.parse(JSON.stringify(node)); contextBaseline.value = JSON.stringify([nodeDraft.value, nodeParents.value]); }
function applyNode() {
  if (!nodeDraft.value || !nodeDraft.value.name.trim()) return;
  const tree = draft.value!, node = JSON.parse(JSON.stringify(nodeDraft.value)) as TalentNode;
  const index = tree.nodes.findIndex(existing => existing.id === node.id);
  if (index < 0) tree.nodes.push(node); else tree.nodes[index] = node;
  tree.edges = [...tree.edges.filter(edge => edge.child !== node.id), ...nodeParents.value.map(parent => tree.edges.find(edge => edge.parent === parent && edge.child === node.id) ?? { parent, child: node.id })];
  selected.value = node.id; nodeDraft.value = null;
  assignRegions();
}
function addSubtree() { if (!prepareContext()) return; const tree = draft.value!; subtreeIsNew.value = true; subtreeDraft.value = { id: uid(), name: t('talents.newSubtree'), description: '', icon: 'mdi-file-tree', imageId: null, maxPoints: 0, x: tree.subtrees.length * 360, y: 0, width: 320, height: 600 }; contextBaseline.value = JSON.stringify(subtreeDraft.value); }
function editSubtree(id: string) { if (!prepareContext()) return; const subtree = draft.value?.subtrees.find(subtree => subtree.id === id); if (!subtree) return; subtreeIsNew.value = false; subtreeDraft.value = JSON.parse(JSON.stringify(subtree)); contextBaseline.value = JSON.stringify(subtreeDraft.value); }
function applySubtree() { if (!subtreeDraft.value || !subtreeDraft.value.name.trim()) return; const tree = draft.value!, subtree = JSON.parse(JSON.stringify(subtreeDraft.value)) as TalentSubtree; const index = tree.subtrees.findIndex(existing => existing.id === subtree.id); if (index < 0) tree.subtrees.push(subtree); else tree.subtrees[index] = subtree; subtreeDraft.value = null; assignRegions(); }
function drawSubtreeRegion() { const id = subtreeDraft.value?.id; applySubtree(); if (id && !subtreeDraft.value) selectRegion.value = id; }
function synchronizeContextConnection(parent: string, child: string, remove = false) {
  if (nodeDraft.value?.id !== child) return;
  nodeParents.value = remove ? nodeParents.value.filter(id => id !== parent) : [...new Set([...nodeParents.value, parent])];
  const baseline = JSON.parse(contextBaseline.value) as [TalentNode, string[]];
  baseline[1] = draft.value!.edges.filter(edge => edge.child === child).map(edge => edge.parent);
  const node = draft.value!.nodes.find(node => node.id === child)!;
  nodeDraft.value.subtreeId = node.subtreeId; baseline[0].subtreeId = node.subtreeId;
  contextBaseline.value = JSON.stringify(baseline);
}
function connectNodes(parent: string, child: string, parentSide: TalentConnectorSide, childSide: TalentConnectorSide) {
  const tree = draft.value!, error = talentConnectionError(tree, parent, child);
  if (error) { localError.value = t('talents.design.connectionErrors.' + error); return; }
  tree.edges.push({ parent, child, parentSide, childSide });
  synchronizeContextConnection(parent, child); localError.value = '';
}
function styleConnection(parent: string, child: string, style: TalentConnectionStyle | null) {
  const edge = draft.value!.edges.find(edge => edge.parent === parent && edge.child === child);
  if (edge) { if (style === null) delete edge.style; else edge.style = style; }
}
function arrowConnection(parent: string, child: string, arrow: TalentArrowStyle | null) {
  const edge = draft.value!.edges.find(edge => edge.parent === parent && edge.child === child);
  if (edge) { if (arrow === null) delete edge.arrow; else edge.arrow = arrow; }
}
function disconnectNodes(parent: string, child: string) {
  draft.value!.edges = draft.value!.edges.filter(edge => edge.parent !== parent || edge.child !== child);
  synchronizeContextConnection(parent, child, true); localError.value = '';
}
function deleteNode(id: string) { const tree = draft.value!; tree.nodes = tree.nodes.filter(node => node.id !== id); tree.edges = tree.edges.filter(edge => edge.parent !== id && edge.child !== id); selected.value = null; nodeDraft.value = null; }
function deleteSubtree(id: string) { const tree = draft.value!; tree.subtrees = tree.subtrees.filter(subtree => subtree.id !== id); tree.nodes.forEach(node => { if (node.subtreeId === id) node.subtreeId = null; }); subtreeDraft.value = null; }
function startSubtreeMove(id: string) { movingSubtree.value = id; subtreeMoveBaseline = JSON.parse(JSON.stringify(draft.value)); localError.value = ''; }
function synchronizeContextPositions() {
  if (!draft.value || !contextBaseline.value) return;
  if (nodeDraft.value) {
    const node = draft.value.nodes.find(node => node.id === nodeDraft.value!.id);
    if (!node) return;
    nodeDraft.value.x = node.x; nodeDraft.value.y = node.y;
    const baseline = JSON.parse(contextBaseline.value) as [TalentNode, string[]];
    baseline[0].x = node.x; baseline[0].y = node.y; contextBaseline.value = JSON.stringify(baseline);
  } else if (subtreeDraft.value) {
    const subtree = draft.value.subtrees.find(subtree => subtree.id === subtreeDraft.value!.id);
    if (!subtree) return;
    subtreeDraft.value.x = subtree.x; subtreeDraft.value.y = subtree.y; subtreeDraft.value.width = subtree.width; subtreeDraft.value.height = subtree.height; subtreeDraft.value.boundsMode = subtree.boundsMode;
    const baseline = JSON.parse(contextBaseline.value) as TalentSubtree;
    baseline.x = subtree.x; baseline.y = subtree.y; baseline.width = subtree.width; baseline.height = subtree.height; baseline.boundsMode = subtree.boundsMode; contextBaseline.value = JSON.stringify(baseline);
  }
}
function moveSubtree(id: string, dx: number, dy: number) { const tree = draft.value!, subtree = tree.subtrees.find(subtree => subtree.id === id); if (!subtree) return; subtree.x += dx; subtree.y += dy; for (const node of tree.nodes) if (node.subtreeId === id) { node.x += dx; node.y += dy; } synchronizeContextPositions(); }
function resizeSubtree(id: string, x: number, y: number, width: number, height: number) { const subtree = draft.value?.subtrees.find(subtree => subtree.id === id); if (!subtree) return; Object.assign(subtree, { x, y, width, height, boundsMode: 'manual' }); synchronizeContextPositions(); }
function endSubtreeMove(id: string) { const tree = draft.value!, subtree = tree.subtrees.find(subtree => subtree.id === id); if (subtree && tree.subtrees.some(other => other.id !== id && subtree.x < other.x + other.width && subtree.x + subtree.width > other.x && subtree.y < other.y + other.height && subtree.y + subtree.height > other.y)) { if (subtreeMoveBaseline) draft.value = subtreeMoveBaseline; localError.value = t('talents.design.overlappingSubtree'); } movingSubtree.value = null; subtreeMoveBaseline = null; assignRegions(); synchronizeContextPositions(); }
function assignRegions() { const tree = draft.value!; if (movingSubtree.value) return; for (const n of tree.nodes) n.subtreeId = tree.subtrees.find(s => n.x >= s.x && n.x < s.x + s.width && n.y >= s.y && n.y < s.y + s.height)?.id ?? null; }
function moveNode(id: string, x: number, y: number) { const n = draft.value!.nodes.find(n => n.id === id)!; n.x = x; n.y = y; assignRegions(); synchronizeContextPositions(); }
function setRegion(id: string, x: number, y: number, width: number, height: number) { const region = draft.value!.subtrees.find(s => s.id === id); if (region) Object.assign(region, { x, y, width, height }); selectRegion.value = null; assignRegions(); }
watch(() => draft.value?.subtrees.map(s => [s.x, s.y, s.width, s.height]), assignRegions, { deep: true });
async function upload(value: File | File[] | null, target: TalentIcon | undefined) { const file = Array.isArray(value) ? value[0] : value; if (!file || !target || uploading.value) return; uploading.value = true; try { const response = await talentImageRequest(props.roomId, undefined, file); target.imageId = (await response.json()).data.id; } catch (error) { localError.value = error instanceof Error ? error.message : String(error); } finally { uploading.value = false; } }
const closeAfterSave = ref(false);
async function save(confirmReset: boolean, closeOnSuccess = closeAfterSave.value) {
  if (!confirmReset) closeAfterSave.value = closeOnSuccess;
  localError.value = ''; assignRegions();
  let tree: TalentTree; try { tree = validateTalentTree(JSON.parse(JSON.stringify(draft.value))); } catch (error) { localError.value = error instanceof Error ? error.message : String(error); return; }
  const result = await service.mutate({ op: 'save', tree, confirmReset }, baseRevision.value);
  if (result?.resetRequired) { resetMembers.value = result.resetRequired; resetDialog.value = true; }
  else if (result) { original.value = JSON.stringify(draft.value); resetDialog.value = false; baseRevision.value = result.talents.revision; if (closeAfterSave.value) open.value = false; }
}

useErrorNotifications(
  () => localError.value,
);
</script>
<style scoped lang="scss" src="@/assets/styles/features/rooms/talents/talent-editor.scss"></style>
