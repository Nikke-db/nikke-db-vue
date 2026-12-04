<template>
  <div
    class="chat-interface"
    :class="{ 'compact-mobile': isCompactMobile }"
  >
    <n-button class="settings-btn" circle @click="showSettings = true">
      <template #icon>
        <n-icon><Settings /></n-icon>
      </template>
    </n-button>

    <n-button class="help-btn" circle @click="showGuide = true">
      <template #icon>
        <n-icon><Help /></n-icon>
      </template>
    </n-button>

    <n-button class="reset-btn" circle @click="resetCharacterPlacement" title="Reset Character Position">
      <template #icon>
        <n-icon><Reset /></n-icon>
      </template>
    </n-button>

    <div
      class="chat-container"
      v-show="chatMode === 'classic' || (chatMode === 'nikke' && !nikkeOverlayVisible)"
      :style="chatContainerStyle"
    >
      <!-- Drag Handle -->
      <div class="chat-drag-handle" @mousedown="startDrag" @touchstart="startDrag">
        <div class="drag-indicator">
          <n-icon size="16"><Draggable /></n-icon>
          <span class="drag-title">Chat</span>
        </div>
        <div class="window-controls">
          <n-button size="tiny" circle quaternary @click="resetChatLayout" title="Reset Position">
            <template #icon
              ><n-icon><Reset /></n-icon
            ></template>
          </n-button>
        </div>
      </div>

      <div class="chat-history" ref="chatHistoryRef">
        <div v-for="(msg, index) in chatHistory" :key="index" :class="['message', msg.role, { 'replay-enabled': enableAnimationReplay && msg.role !== 'user' && (msg.animation || msg.character), selected: selectedMessageIndex === index }]" @click="!isLoading && msg.role !== 'user' ? replayMessage(msg, index) : null">
          <div class="message-content" v-html="renderMarkdown(msg.content)"></div>
          <div v-if="index === chatHistory.length - 1 && !isLoading && msg.role === 'assistant'" class="message-top-actions" style="right: 0; left: auto">
            <n-button size="tiny" circle type="warning" @click.stop="regenerateResponse" title="Retry this message">
              <template #icon
                ><n-icon><Renew /></n-icon
              ></template>
            </n-button>
          </div>
          <div v-if="index === chatHistory.length - 1 && !isLoading && msg.role !== 'system'" class="message-actions">
            <n-button size="tiny" circle type="error" @click.stop="deleteLastMessage" title="Delete last message">
              <template #icon
                ><n-icon><TrashCan /></n-icon
              ></template>
            </n-button>
          </div>
        </div>
        <div v-if="isLoading" class="message assistant">
          <div class="message-content loading-container">
            <n-spin size="small" v-if="isGenerating" />
            <transition name="fade" mode="out-in">
              <span :key="loadingStatus" class="loading-text">{{ loadingStatus }}</span>
            </transition>
          </div>
        </div>
      </div>

      <div class="chat-input-area" style="gap: 6px">
        <n-input v-model:value="userInput" type="textarea" :placeholder="isApiKeyMissing ? 'Please enter API Key in settings' : 'Type your message...'" :disabled="isApiKeyMissing" :autosize="{ minRows: 1, maxRows: 3 }" @keydown.enter.prevent="handleEnter" />
        <template v-if="!isCompactMobile">
          <n-button type="primary" @click="sendMessage" :disabled="(isLoading && !counselingActive) || !userInput.trim() || isApiKeyMissing">Send</n-button>
          <n-button type="error" @click="stopGeneration" v-if="isLoading">Stop</n-button>
          <n-button type="success" @click="nextAction" v-if="(waitingForNext || !isLoading) && chatHistory.length > 0" :disabled="isApiKeyMissing && !(counselingActive && waitingForNext)">
            {{ waitingForNext ? 'Next' : 'Continue' }}
          </n-button>
          <n-button type="warning" @click="retryLastMessage" v-if="showRetry && !isLoading" :disabled="isApiKeyMissing">Retry</n-button>
        </template>
        <template v-else>
          <div class="mobile-overflow-inline">
            <n-button size="tiny" quaternary circle title="More" aria-label="More actions" aria-haspopup="true" :aria-expanded="showMobileOverflowMenu" @click="toggleMobileOverflowMenu">
              <template #icon><n-icon><OverflowMenuHorizontal /></n-icon></template>
            </n-button>
            <transition name="fade">
              <div v-if="showMobileOverflowMenu" class="mobile-overflow-sheet" @click="closeMobileOverflowMenu">
                <div class="mobile-overflow-sheet-content">
                  <button type="button" class="mobile-overflow-sheet-close" @click="closeMobileOverflowMenu" aria-label="Close menu">
                    <n-icon><Close /></n-icon>
                  </button>
                  <div class="mobile-overflow-sheet-title">Actions</div>
                  <button type="button" class="mobile-overflow-sheet-item" :disabled="chatHistory.length === 0 || isLoading" @click="saveSession">Save session</button>
                  <button type="button" class="mobile-overflow-sheet-item" :disabled="isLoading" @click="triggerRestore">Load session</button>
                  <button type="button" class="mobile-overflow-sheet-item" :disabled="isCompactSummaryDisabled" @click="handleCompactSummary">Compaction</button>
                  <button type="button" class="mobile-overflow-sheet-item" @click="showRosterList = !showRosterList">Characters</button>
                  <button type="button" class="mobile-overflow-sheet-item" :disabled="isLoading" @click="showPresetsModal = true">Presets</button>
                  <button type="button" class="mobile-overflow-sheet-item" :disabled="!storySummary || isLoading" @click="openSummaryModal">Story Summary</button>
                </div>
              </div>
            </transition>
          </div>
          <div class="mobile-btn-row">
            <n-button type="primary" size="tiny" circle @click="sendMessage" :disabled="(isLoading && !counselingActive) || !userInput.trim() || isApiKeyMissing" title="Send" aria-label="Send message">
              <template #icon><n-icon><Send /></n-icon></template>
            </n-button>
            <n-button type="error" size="tiny" circle @click="stopGeneration" v-if="isLoading" title="Stop" aria-label="Stop generation">
              <template #icon><n-icon><Stop /></n-icon></template>
            </n-button>
            <n-button type="success" size="tiny" circle @click="nextAction" v-if="(waitingForNext || !isLoading) && chatHistory.length > 0" :disabled="isApiKeyMissing && !(counselingActive && waitingForNext)" title="Continue" aria-label="Continue">
              <template #icon><n-icon><Play /></n-icon></template>
            </n-button>
            <n-button type="warning" size="tiny" circle @click="retryLastMessage" v-if="showRetry && !isLoading" :disabled="isApiKeyMissing" title="Retry" aria-label="Retry">
              <template #icon><n-icon><Renew /></n-icon></template>
            </n-button>
            <n-button type="error" size="tiny" circle @click="resetSession" :disabled="isLoading || chatHistory.length === 0" title="Reset Session" aria-label="Reset session">
              <template #icon><n-icon><Reset /></n-icon></template>
            </n-button>
          </div>
        </template>
      </div>

      <div v-if="showSavingFirstTurnInput" class="save-first-turn-row">
        <n-input v-model:value="savingFirstTurnName" size="small" placeholder="Preset name..." @keydown.enter="confirmSaveFirstTurnPreset" style="flex: 1" />
        <n-button size="tiny" type="primary" @click="confirmSaveFirstTurnPreset" :disabled="!savingFirstTurnName.trim()">Save</n-button>
        <n-button size="tiny" @click="cancelSaveFirstTurnPreset">Cancel</n-button>
      </div>

      <div v-if="!isCompactMobile" class="session-controls" :style="{ '--chat-width': chatSize.width + 'px' }">
        <n-tooltip trigger="hover">
          <template #trigger>
            <n-button type="error" size="small" @click="saveSession" :disabled="chatHistory.length === 0 || isLoading" :style="{ opacity: chatHistory.length === 0 || isLoading ? 0.4 : 0.8, transition: 'opacity 0.15s' }">
              <template #icon
                ><n-icon><Save /></n-icon
              ></template>
            </n-button>
          </template>
          Save
        </n-tooltip>
        <n-tooltip trigger="hover">
          <template #trigger>
            <n-button type="warning" size="small" @click="triggerRestore" :disabled="isLoading" :style="{ opacity: isLoading ? 0.4 : 0.8, transition: 'opacity 0.15s' }">
              <template #icon
                ><n-icon><Upload /></n-icon
              ></template>
            </n-button>
          </template>
          Load
        </n-tooltip>
        <n-tooltip trigger="hover">
          <template #trigger>
            <n-button type="error" size="small" @click="resetSession" :disabled="isLoading || chatHistory.length === 0" :style="{ opacity: chatHistory.length === 0 || isLoading ? 0.4 : 0.8, transition: 'opacity 0.15s' }">
              <template #icon
                ><n-icon><Reset /></n-icon
              ></template>
            </n-button>
          </template>
          Reset
        </n-tooltip>
        <n-button type="info" size="small" @click="handleCompactSummary" :disabled="isCompactSummaryDisabled" :style="{ opacity: isCompactSummaryDisabled ? 0.4 : 0.8, transition: 'opacity 0.15s' }">
          <template #icon
            ><n-icon><TextScale /></n-icon
          ></template>
          Compaction
        </n-button>
        <div class="story-character-inline">
          <div class="story-character-inline-header">
            <n-button size="small" type="primary" @click="showRosterList = !showRosterList">Characters</n-button>
            <n-button v-if="showRosterList" size="small" type="success" @click="addRosterRow">+</n-button>
            <n-tooltip trigger="hover">
              <template #trigger>
                <n-button size="small" type="primary" @click="showPresetsModal = true" :disabled="isLoading">
                  <template #icon>
                    <n-icon><Bookmark /></n-icon>
                  </template>
                </n-button>
              </template>
              Presets
              </n-tooltip>
              <n-tooltip trigger="hover">
                <template #trigger>
                  <n-button size="small" type="info" @click="openSummaryModal" :disabled="!storySummary || isLoading">
                    <template #icon>
                      <n-icon><Document /></n-icon>
                    </template>
                  </n-button>
                </template>
                View/Edit Story Summary
              </n-tooltip>
              <n-button v-if="rosterRows.length > 0 && showRosterList" size="small" type="info" @click="saveRosterAsPreset">Save as preset</n-button>
            <n-button v-if="userInput.trim() && chatHistory.length === 0" size="small" type="info" @click="saveFirstTurnAsPreset">Save first turn</n-button>
          </div>
          <div v-if="showRosterList" class="story-character-list">
            <div v-for="entry in rosterRows" :key="entry.key" class="story-character-row compact">
              <n-select class="story-character-select" :value="entry.selection" :options="availableRosterOptions" filterable placeholder="Character" @update:value="(val) => updateRosterSelection(entry, val as string)" />
              <n-select v-if="getSkinOptionsForEntry(entry).length > 0" class="story-character-select" :value="entry.skinId || getSkinOptionsForEntry(entry)[0]?.value" :options="getSkinOptionsForEntry(entry)" filterable placeholder="Skin" @update:value="(val) => updateRosterSkin(entry, val as string)" />
              <n-tag v-if="entry.source === 'ai'" size="small" type="warning">AI</n-tag>
              <n-button size="tiny" type="error" @click="removeRosterRow(entry)">Remove</n-button>
            </div>
            <div v-if="showSavingPresetInput" class="story-character-row compact save-preset-row">
              <n-input v-model:value="savingPresetName" size="small" placeholder="Preset name..." @keydown.enter="confirmSavePreset" style="flex: 1" />
              <n-button size="tiny" type="primary" @click="confirmSavePreset" :disabled="!savingPresetName.trim()">Save</n-button>
              <n-button size="tiny" @click="cancelSavePreset">Cancel</n-button>
            </div>
          </div>
        </div>
        <n-popover trigger="click" v-model:show="showRemindersDropdown" placement="top" to="body">
          <template #trigger>
            <n-button type="info" size="small" :style="{ opacity: isLoading ? 0.4 : 0.8, transition: 'opacity 0.15s' }">
              <template #icon>
                <n-icon><Help /></n-icon>
              </template>
              Problems?
            </n-button>
          </template>
          <div class="problems-popover-content">
            <div class="problems-popover-header">Inject one or more reminders to the model for the next turn:</div>
            <div class="problems-popover-row">
              <n-checkbox v-model:checked="invalidJsonToggle">Invalid JSON Schema</n-checkbox>
              <n-checkbox v-model:checked="invalidJsonAuto" size="small">Auto</n-checkbox>
              <n-checkbox v-model:checked="invalidJsonPersist" size="small">Persist</n-checkbox>
            </div>
            <div class="problems-popover-row">
              <n-checkbox v-model:checked="incorrectAnimationsToggle">Incorrect or Lazy Animations</n-checkbox>
              <n-checkbox v-model:checked="incorrectAnimationsPersist" size="small">Persist</n-checkbox>
            </div>
            <n-checkbox v-model:checked="honorificsToggle">Incorrect Honorifics</n-checkbox>
            <n-checkbox v-model:checked="narrationAndDialogueNotSplitToggle">Narration and Dialogue Not Split</n-checkbox>
            <n-checkbox v-model:checked="wrongSpeechStylesToggle">Using Wrong Speech Styles</n-checkbox>
            <n-checkbox v-if="mode !== 'story'" v-model:checked="aiControllingUserToggle">AI Is Controlling Me</n-checkbox>
            <n-checkbox v-model:checked="incorrectSpeakerLabelingToggle">Incorrect Speaker Labeling</n-checkbox>
            <n-checkbox v-model:checked="narrationAsDialogueToggle">Narration presented as dialogue</n-checkbox>
            <n-checkbox v-model:checked="wrongCharacterOnScreenToggle">Wrong character on screen</n-checkbox>
            <n-checkbox v-if="isCustomPlayerCharacterActive" v-model:checked="npcUsingCommanderHonorificsToggle">NPCs are using Commander's honorifics with me</n-checkbox>
            <n-checkbox v-if="isCustomPlayerCharacterActive" v-model:checked="commanderPresentButSilentToggle">Commander is present but not talking</n-checkbox>
          </div>
        </n-popover>
      </div>

      <!-- Compact mobile roster list (rendered outside .session-controls so overflow-menu toggle works) -->
      <div v-if="isCompactMobile && showRosterList" class="session-controls compact-roster" :style="{ '--chat-width': chatSize.width + 'px' }">
        <div class="story-character-inline">
          <div class="story-character-inline-header">
            <n-button size="small" type="primary" @click="showRosterList = !showRosterList">Characters</n-button>
            <n-button size="small" type="success" @click="addRosterRow">+</n-button>
            <n-button v-if="rosterRows.length > 0" size="small" type="info" @click="saveRosterAsPreset">Save as preset</n-button>
            <n-button v-if="userInput.trim() && chatHistory.length === 0" size="small" type="info" @click="saveFirstTurnAsPreset">Save first turn</n-button>
          </div>
          <div class="story-character-list">
            <div v-for="entry in rosterRows" :key="entry.key" class="story-character-row compact">
              <n-select class="story-character-select" :value="entry.selection" :options="availableRosterOptions" filterable placeholder="Character" @update:value="(val) => updateRosterSelection(entry, val as string)" />
              <n-select v-if="getSkinOptionsForEntry(entry).length > 0" class="story-character-select" :value="entry.skinId || getSkinOptionsForEntry(entry)[0]?.value" :options="getSkinOptionsForEntry(entry)" filterable placeholder="Skin" @update:value="(val) => updateRosterSkin(entry, val as string)" />
              <n-tag v-if="entry.source === 'ai'" size="small" type="warning">AI</n-tag>
              <n-button size="tiny" type="error" @click="removeRosterRow(entry)">Remove</n-button>
            </div>
            <div v-if="showSavingPresetInput" class="story-character-row compact save-preset-row">
              <n-input v-model:value="savingPresetName" size="small" placeholder="Preset name..." @keydown.enter="confirmSavePreset" style="flex: 1" />
              <n-button size="tiny" type="primary" @click="confirmSavePreset" :disabled="!savingPresetName.trim()">Save</n-button>
              <n-button size="tiny" @click="cancelSavePreset">Cancel</n-button>
            </div>
          </div>
        </div>
      </div>

      <!-- Modals always rendered so overflow-menu buttons can trigger them -->
      <n-modal v-model:show="showPresetsModal" preset="card" title="Presets" style="max-width: 640px">
          <n-tabs v-model:value="activePresetTab" type="segment" animated>
            <n-tab-pane name="roster" tab="Roster">
              <div v-if="presets.length === 0" style="text-align: center; padding: 20px; color: #888">
                No roster presets saved yet. Add characters to the roster and click <strong>Save as preset</strong> to create one.
              </div>
              <div v-else class="presets-list">
                <div style="display: flex; justify-content: flex-end; margin-bottom: 8px; padding: 0 4px;">
                  <n-popconfirm @positive-click="deleteAllPresetsConfirm">
                    <template #trigger>
                      <n-button size="tiny" type="error" quaternary>Delete All</n-button>
                    </template>
                    Delete all roster presets? This action cannot be undone.
                  </n-popconfirm>
                </div>
                <div v-for="preset in presets" :key="preset.id" class="preset-item">
                  <div class="preset-info">
                    <div class="preset-name-row">
                      <span v-if="editingPresetId !== preset.id" class="preset-name">{{ preset.name }}</span>
                      <n-input v-else v-model:value="editingPresetName" size="small" style="max-width: 200px" @keydown.enter="confirmRename(preset.id)" />
                      <span class="preset-meta">{{ preset.roster.length }} character(s) &middot; {{ formatPresetDate(preset.createdAt) }}</span>
                    </div>
                    <div class="preset-chars">
                      <span v-for="(entry, i) in preset.roster.slice(0, 5)" :key="entry.key" class="preset-char-tag">{{ getPresetCharName(entry) }}<span v-if="i < Math.min(preset.roster.length, 5) - 1">, </span></span>
                      <span v-if="preset.roster.length > 5" class="preset-char-more">+{{ preset.roster.length - 5 }} more</span>
                    </div>
                  </div>
                  <div class="preset-actions">
                    <n-button size="tiny" type="primary" @click="loadPreset(preset)">Load</n-button>
                    <n-button size="tiny" @click="startRename(preset)">{{ editingPresetId === preset.id ? 'Cancel' : 'Rename' }}</n-button>
                    <n-popconfirm @positive-click="deletePresetConfirm(preset.id)">
                      <template #trigger>
                        <n-button size="tiny" type="error" @click="deletePresetTarget = preset.id">Delete</n-button>
                      </template>
                      Delete preset "{{ preset.name }}"?
                    </n-popconfirm>
                  </div>
                </div>
              </div>
            </n-tab-pane>
            <n-tab-pane name="firstTurn" tab="First Turn">
              <div v-if="firstTurnPresets.length === 0" style="text-align: center; padding: 20px; color: #888">
                No first turn presets saved yet. Type your opening message and click <strong>Save as first turn</strong> to create one.
              </div>
              <div v-else class="presets-list">
                <div style="display: flex; justify-content: flex-end; margin-bottom: 8px; padding: 0 4px;">
                  <n-popconfirm @positive-click="deleteAllFirstTurnPresetsConfirm">
                    <template #trigger>
                      <n-button size="tiny" type="error" quaternary>Delete All</n-button>
                    </template>
                    Delete all first turn presets? This action cannot be undone.
                  </n-popconfirm>
                </div>
                <div v-for="preset in firstTurnPresets" :key="preset.id" class="preset-item">
                  <div class="preset-info">
                    <div class="preset-name-row">
                      <span class="preset-name">{{ preset.name }}</span>
                      <span class="preset-meta"><template v-if="preset.sessionType">{{ formatSessionType(preset.sessionType) }} &middot; </template>{{ formatPresetDate(preset.createdAt) }}</span>
                    </div>
                    <div class="preset-message-preview">{{ preset.message.length > 120 ? preset.message.slice(0, 120) + '...' : preset.message }}</div>
                    <div v-if="preset.playAsDifferentCharacter && preset.playerCharacterName" style="font-size: 11px; color: #888; margin-top: 2px;">
                      Play as: {{ preset.playerCharacterName }}
                    </div>
                    <div v-if="preset.roster && preset.roster.length > 0" class="preset-chars">
                      <span v-for="(entry, i) in preset.roster.slice(0, 5)" :key="entry.key" class="preset-char-tag">{{ getPresetCharName(entry) }}<span v-if="i < Math.min(preset.roster.length, 5) - 1">, </span></span>
                      <span v-if="preset.roster.length > 5" class="preset-char-more">+{{ preset.roster.length - 5 }} more</span>
                    </div>
                  </div>
                  <div class="preset-actions">
                    <n-button size="tiny" type="primary" @click="loadFirstTurnPreset(preset)">Load</n-button>
                    <n-button size="tiny" type="info" @click="openFirstTurnEditModal(preset)">Edit</n-button>
                    <n-popconfirm @positive-click="deleteFirstTurnPresetConfirm(preset.id)">
                      <template #trigger>
                        <n-button size="tiny" type="error" @click="deleteFirstTurnPresetTarget = preset.id">Delete</n-button>
                      </template>
                      Delete preset "{{ preset.name }}"?
                    </n-popconfirm>
                  </div>
                </div>
              </div>
            </n-tab-pane>
            <n-tab-pane name="counseling" tab="Counseling">
              <div v-if="counselingIndexLoading" style="display: flex; align-items: center; justify-content: center; gap: 8px; padding: 24px; color: #888">
                <n-spin size="small" />
                <span>Loading counseling sessions...</span>
              </div>
              <n-alert v-else-if="counselingIndexError && counselingMenuEntries.length === 0" type="error" style="margin: 8px 0">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px">
                  <span>{{ counselingIndexError }}</span>
                  <n-button size="small" @click="ensureCounselingIndexLoaded">Retry</n-button>
                </div>
              </n-alert>
              <div v-else-if="counselingMenuEntries.length === 0" style="text-align: center; padding: 20px; color: #888">
                No counseling sessions are loaded.
              </div>
              <div v-else class="presets-list">
                <n-alert v-if="counselingIndexError" type="error" closable style="margin-bottom: 12px" @close="counselingIndexError = null">
                  {{ counselingIndexError }}
                </n-alert>
                <section v-for="character in counselingMenuEntries" :key="character.id" class="counseling-character-group">
                  <button type="button" class="counseling-character" :aria-expanded="isCounselingCharacterOpen(character.id)" @click="toggleCounselingCharacter(character.id)">
                    <span>{{ character.name }}</span>
                    <n-icon size="16" :class="['counseling-character-chevron', { open: isCounselingCharacterOpen(character.id) }]"><ChevronRight /></n-icon>
                  </button>
                  <div v-if="isCounselingCharacterOpen(character.id)" class="counseling-sessions">
                    <div v-for="counselingSession in character.sessions" :key="counselingSession.id" class="preset-item">
                      <div class="preset-info">
                        <div class="preset-name-row">
                          <span class="preset-name">{{ counselingSession.label }}</span>
                        </div>
                        <div class="preset-message-preview">{{ counselingSession.blurb }}</div>
                      </div>
                      <div class="preset-actions">
                        <n-button
                          size="tiny"
                          type="primary"
                          :loading="loadingCounselingSessionId === counselingSession.id"
                          :disabled="isLoading || loadingCounselingSessionId !== null"
                          @click="startCounselingSession(character.id, counselingSession.id)"
                        >Play</n-button>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </n-tab-pane>
          </n-tabs>
          <template v-if="(activePresetTab === 'roster' && presets.length >= ROSTER_MAX_PRESETS) || (activePresetTab === 'firstTurn' && firstTurnPresets.length >= FIRST_TURN_MAX_PRESETS)" #header-extra>
            <n-tag type="warning" size="small">Full ({{ activePresetTab === 'roster' ? presets.length : firstTurnPresets.length }}/{{ activePresetTab === 'roster' ? ROSTER_MAX_PRESETS : FIRST_TURN_MAX_PRESETS }})</n-tag>
          </template>
          <template #footer>
            <template v-if="activePresetTab === 'roster'">
              <div class="presets-footer">
                <n-button size="small" @click="exportAllPresets" :disabled="presets.length === 0">Export All</n-button>
                <n-button size="small" @click="triggerPresetImport">Import</n-button>
              </div>
              <n-alert v-if="presetImportWarning" type="warning" closable style="margin-top: 12px" @close="presetImportWarning = ''">
                {{ presetImportWarning }}
              </n-alert>
              <n-alert v-if="presetImportSuccess" type="success" closable style="margin-top: 12px" @close="presetImportSuccess = ''">
                {{ presetImportSuccess }}
              </n-alert>
            </template>
            <template v-else-if="activePresetTab === 'firstTurn'">
              <div class="presets-footer">
                <n-button size="small" @click="exportAllFirstTurnPresets" :disabled="firstTurnPresets.length === 0">Export All</n-button>
                <n-button size="small" @click="triggerFirstTurnPresetImport">Import</n-button>
              </div>
              <n-alert v-if="firstTurnPresetImportWarning" type="warning" closable style="margin-top: 12px" @close="firstTurnPresetImportWarning = ''">
                {{ firstTurnPresetImportWarning }}
              </n-alert>
              <n-alert v-if="firstTurnPresetImportSuccess" type="success" closable style="margin-top: 12px" @close="firstTurnPresetImportSuccess = ''">
                {{ firstTurnPresetImportSuccess }}
              </n-alert>
            </template>
          </template>
        </n-modal>
        <n-modal v-model:show="showSummaryModal" preset="card" title="Story Summary" style="max-width: 600px">
          <n-form-item label="Current Summary">
            <n-input
              v-model:value="editableSummary"
              type="textarea"
              :rows="12"
              placeholder="No summary yet..."
            />
          </n-form-item>
          <template #footer>
            <n-space justify="end">
              <n-button @click="cancelSummaryEdit">Cancel</n-button>
              <n-button type="primary" @click="saveSummaryEdit">Save</n-button>
            </n-space>
          </template>
        </n-modal>
        <n-modal v-model:show="showFirstTurnEditModal" preset="card" title="Edit First Turn Preset" style="max-width: 600px">
          <n-form class="first-turn-edit-modal-form" :show-feedback="false" label-placement="top" :model="firstTurnEditForm">
            <n-form-item label="Preset Name" path="name">
              <n-input
                v-model:value="firstTurnEditForm.name"
                placeholder="Preset name..."
                @keydown.enter="confirmFirstTurnEdit"
              />
            </n-form-item>
            <n-form-item label="Mode" path="sessionType">
              <n-radio-group v-model:value="firstTurnEditForm.sessionType" name="first-turn-edit-mode">
                <n-radio-button value="roleplay">Roleplay</n-radio-button>
                <n-radio-button value="story">Story</n-radio-button>
                <n-radio-button value="game">Game</n-radio-button>
              </n-radio-group>
            </n-form-item>
            <n-form-item label="Play As Different Character" path="playAsDifferentCharacter">
              <div style="display: flex; align-items: center; gap: 8px">
                <n-switch v-model:value="firstTurnEditForm.playAsDifferentCharacter" />
                <span style="font-size: 11px; color: #888">
                  {{ firstTurnEditForm.playAsDifferentCharacter ? 'Playing as a custom character' : 'Playing as the Commander' }}
                </span>
              </div>
            </n-form-item>
            <n-form-item v-if="firstTurnEditForm.playAsDifferentCharacter" label="Player Character" path="playerCharacterName">
              <n-select
                v-model:value="firstTurnEditForm.playerCharacterName"
                :options="playerCharacterOptions"
                filterable
                placeholder="Select character"
              />
            </n-form-item>
            <n-form-item label="First Prompt" path="message" :style="{ marginBottom: 0 }">
              <n-input
                v-model:value="firstTurnEditForm.message"
                type="textarea"
                :rows="6"
                placeholder="Opening message..."
              />
            </n-form-item>
          </n-form>
          <template #footer>
            <n-space justify="end">
              <n-button @click="cancelFirstTurnEdit">Cancel</n-button>
              <n-button type="primary" :disabled="!firstTurnEditForm.message.trim() || !firstTurnEditForm.name.trim()" @click="confirmFirstTurnEdit">Save</n-button>
            </n-space>
          </template>
        </n-modal>

      <!-- Resize Handles -->
      <div class="resize-handle nw" @mousedown="startResize($event, 'nw')" @touchstart="startResize($event, 'nw')"></div>
      <div class="resize-handle ne" @mousedown="startResize($event, 'ne')" @touchstart="startResize($event, 'ne')"></div>
      <div class="resize-handle sw" @mousedown="startResize($event, 'sw')" @touchstart="startResize($event, 'sw')"></div>
      <div class="resize-handle se" @mousedown="startResize($event, 'se')" @touchstart="startResize($event, 'se')">
        <n-icon size="16"><Maximize /></n-icon>
      </div>
    </div>

    <!-- NIKKE Mode Overlay -->
    <NikkeChatOverlay
      :class="{ 'compact-mobile': isCompactMobile }"
      :chatMode="chatMode"
      :nikkeOverlayVisible="nikkeOverlayVisible"
      :nikkeOverlayPassthrough="nikkeOverlayPassthrough"
      :nikkeCurrentSpeaker="nikkeCurrentSpeaker"
      :nikkeDisplayedText="nikkeDisplayedText"
      :nikkeSpeakerColor="nikkeSpeakerColor"
      :gameChoices="gameChoices"
      @stop="closeNikkeOverlay"
      @game-choice="queueGameChoice"
    />

    <n-drawer v-model:show="showSettings" width="300" placement="right">
      <n-drawer-content title="Settings">
        <n-form>
          <n-form-item>
            <template #label>
              Advanced Settings
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>Toggle to show/hide advanced settings.</div>
              </n-popover>
            </template>
            <n-switch v-model:value="showAdvancedSettings" />
          </n-form-item>
          <n-form-item>
            <template #label>
              Mobile Optimizations
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Automatically enables Low Power Mode, disables text-to-speech and forces NIKKE visual mode to improve performance on mobile devices.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="mobileOptimizations" />
          </n-form-item>
          <h4 class="settings-section-header accent-blue">AI Provider & Model</h4>
          <n-divider />
          <n-form-item label="API Provider">
            <n-select v-model:value="apiProvider" :options="storyProviderOptions" />
          </n-form-item>

          <n-form-item v-if="apiProvider === 'zai'" label="Z.AI key type">
            <n-select v-model:value="zaiKeyPlan" :options="zaiKeyPlanOptions" />
          </n-form-item>
          <n-alert v-if="apiProvider === 'zai'" type="info" style="margin-bottom: 12px" title=""> Pay as you go and Coding plan keys call different endpoints. Choose the plan that issued the key. A mismatch is billed to the wrong product or the call fails. </n-alert>

          <n-form-item label="Local Endpoint URL" v-if="apiProvider === 'local'">
            <n-input v-model:value="localUrl" placeholder="http://localhost:5001/v1" />
          </n-form-item>

          <n-form-item label="API Key (Optional)" v-if="apiProvider === 'local'">
            <n-input v-model:value="localApiKey" type="password" show-password-on="click" placeholder="Enter API Key (optional)" />
          </n-form-item>

          <n-form-item label="API Key" v-if="apiProvider !== 'local'">
            <n-input v-model:value="apiKey" type="password" show-password-on="click" placeholder="Enter API Key" />
          </n-form-item>
          <n-alert type="info" style="margin-bottom: 12px" title=""> Your API key is stored locally in your browser's local storage, and it is never sent to Nikke-DB. </n-alert>
          <n-alert v-if="apiProvider === 'pollinations'" type="info" style="margin-bottom: 12px" title=""> For Pollinations, register at <a href="https://enter.pollinations.ai" target="_blank">enter.pollinations.ai</a> to get a required API key. </n-alert>
          <n-alert type="warning" style="margin-bottom: 12px" title=""> Users are responsible for any possible cost using this functionality. </n-alert>

          <n-form-item label="Model" v-if="apiProvider !== 'local'">
            <n-select v-model:value="model" :options="modelOptions" />
          </n-form-item>

          <n-form-item v-if="apiProvider === 'local'">
            <template #label>
              Model
              <n-popover trigger="hover" placement="bottom" style="max-width: 320px">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Queries your endpoint's OpenAI-compatible <code>/models</code> route. You can also type a custom model identifier or leave this blank if your local server already has a model loaded.
                </div>
              </n-popover>
            </template>
            <div style="width: 100%; display: flex; flex-direction: column; gap: 6px">
              <div style="display: flex; gap: 8px; width: 100%">
                <n-select
                  v-if="localModelOptions.length > 0"
                  :value="localModel || null"
                  :options="localModelOptions"
                  :loading="localModelsLoading"
                  filterable
                  tag
                  clearable
                  placeholder="Select or enter a model ID"
                  style="flex: 1"
                  @update:value="onUpdateLocalModel"
                />
                <n-input
                  v-else
                  v-model:value="localModel"
                  clearable
                  placeholder="Enter custom model ID (optional)"
                  style="flex: 1"
                />
                <n-button
                  secondary
                  :loading="localModelsLoading"
                  title="Refresh models from endpoint"
                  aria-label="Refresh models from endpoint"
                  @click="refreshModels('local', localModel || undefined)"
                >
                  <template #icon>
                    <n-icon>
                      <Renew />
                    </n-icon>
                  </template>
                </n-button>
              </div>
              <span v-if="localModelsFetchFailed && localModelOptions.length === 0" style="font-size: 12px; color: #999">
                Could not fetch models from endpoint. Enter a custom model identifier above or leave blank.
              </span>
            </div>
          </n-form-item>

          <n-form-item v-if="showAdvancedSettings && reasoningEffortOptions.length > 0">
            <template #label>
              Reasoning Effort
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Controls how much time/budget the model spends "thinking" before answering.<br /><br />
                  Recommended to use lower values or disable thinking entirely. <br /><br />
                  Has no effect on models without thinking capabilities.
                </div>
              </n-popover>
            </template>
            <n-select v-model:value="reasoningEffort" :options="reasoningEffortOptions" />
          </n-form-item>
          <n-form-item v-if="showAdvancedSettings && apiProvider === 'openrouter'">
            <template #label>
              Model Speed
              <n-popover trigger="hover" placement="bottom" style="max-width: 360px">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Model Speed picks an OpenRouter service tier. Default uses the model's normal price and speed and sends no tier.<br /><br />
                  Slow requests flex, which costs less and can be slower or less available. Fast requests priority, which costs more.<br /><br />
                  If the model has no such tier, the choice is ignored and the request runs like Default.
                </div>
              </n-popover>
            </template>
            <n-select v-model:value="openRouterSpeed" :options="modelSpeedOptions" />
          </n-form-item>
          <n-divider />

          <h4 class="settings-section-header accent-green">AI Settings</h4>
          <n-divider />
          <n-form-item v-if="isDev">
            <template #label>
              Debug Mode
              <n-popover trigger="hover" placement="bottom" style="max-width: 300px">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Developer-only. When enabled:<br /><br />
                  If Reasoning Effort is not None, the model's thinking is logged to the console separately from the Raw AI Response.<br /><br />
                  The JSON contract includes <code>anim_reason</code> immediately after <code>animation</code>, so the model explains why it chose that animation.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="debugModeEnabled" />
          </n-form-item>
          <n-form-item v-if="showAdvancedSettings">
            <template #label>
              Low-Context Mode <span style="font-size: smaller">(Not Recommended)</span>
              <n-popover trigger="hover" placement="bottom" style="max-width: 300px">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  This mode severely limits the AI's context by stripping backstory information and forcing aggressive summarization. It is <strong>only intended and recommended</strong> when using a model with a <strong>very small context window</strong> (e.g., 8K or 16K tokens), where even short sessions may exceed the limit.<br /><br />
                  For models with larger context windows (32K+), this mode will unnecessarily degrade response quality.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="lowContextMode" />
          </n-form-item>
          <n-form-item v-if="showAdvancedSettings">
            <template #label>
              Tokens Usage
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Controls how often the story is summarized to save tokens. Will affect costs and speed.<br /><br />Does not affect the Save and Load functionality.<br /><br />
                  <strong>Low:</strong> Summarizes every 10 turns. Cost-efficient.<br />
                  <strong>Medium:</strong> Summarizes every 30 turns. Balanced.<br />
                  <strong>High:</strong> Summarizes every 60 turns. Not recommended.<br />
                  <strong>Goddess:</strong> Disables summarization and sends the full history to the model on every turn. This may result in higher costs and slower responses in time, but with certain models it may provide the best context for the AI.
                </div>
              </n-popover>
            </template>
            <n-select v-model:value="tokenUsage" :options="tokenUsageOptions" :disabled="lowContextMode" :style="{ opacity: lowContextMode ? 0.5 : 1 }" />
          </n-form-item>

          <n-form-item v-if="showAdvancedSettings && isDev">
            <template #label>
              Context Caching
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Adds explicit caching headers for supported models (Claude, Gemini) on OpenRouter and Pollinations.<br /><br />
                  Significantly reduces costs for long conversations by caching the history.<br />
                  Other models (OpenAI, DeepSeek) cache automatically without this setting.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="enableContextCaching" />
          </n-form-item>

          <n-form-item v-if="showAdvancedSettings && tokenUsage !== 'goddess'">
            <template #label>
              Automatically Compact Summaries
              <n-popover trigger="hover" placement="bottom" style="max-width: 300px">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  When enabled, the story summary is automatically compacted after a set number of summarizations to prevent it from growing too large and consuming tokens.<br /><br />
                  You can also compact manually using the button in the chat area.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="autoCompactSummaries" :disabled="lowContextMode" :style="{ opacity: lowContextMode ? 0.5 : 1 }" />
          </n-form-item>

          <n-form-item v-if="showAdvancedSettings && autoCompactSummaries && tokenUsage !== 'goddess'" label="Compact every N summarizations">
            <n-select v-model:value="autoCompactFrequency" :options="compactFrequencyOptions" :disabled="lowContextMode" :style="{ opacity: lowContextMode ? 0.5 : 1 }" />
          </n-form-item>
          <n-divider />

          <h4 class="settings-section-header accent-light-blue">Knowledge & Search</h4>
          <n-divider />

          <n-form-item v-if="showAdvancedSettings">
            <template #label>
              Allow Web Search Fallback <span style="font-size: smaller">(Recommended)</span>
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div v-html="computedWebSearchFallbackHelpText"></div>
              </n-popover>
            </template>
            <n-switch v-model:value="allowWebSearchFallback" :disabled="computedUsesWikiFetch || computedUsesPollinationsAutoFallback" />
          </n-form-item>
          <n-divider />

          <h4 class="settings-section-header accent-orange">Story Mode & Features</h4>
          <n-divider />
          <n-form-item>
            <template #label>
              Mode
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  <strong>Roleplay:</strong> Play as the Commander by default, or optionally as another supported character from Settings. Your input in the chatbox is treated as dialogue. Wrap your text in [] for actions and to steer the story.<br /><br />
                  <strong>Story:</strong> Automatically generates a story based on your input. It is strongly recommended to enter the names of the characters you want in the scene and its setting in the first prompt. While the story is being played out, you can send more prompts to steer the narrative in the direction you want, or click 'Continue' to advance.<br /><br />
                  <strong>Game:</strong> Similar to Roleplay, but instead of typing in the chatbox, you are presented choices similarly to the videogame. You may still override the choices by typing your own after pressing the red X icon on the upper right corner. The active player character can also be changed from Settings before the session starts.
                </div>
              </n-popover>
            </template>
            <n-radio-group v-model:value="mode" name="modegroup">
              <n-radio-button value="roleplay">Roleplay</n-radio-button>
              <n-radio-button value="story">Story</n-radio-button>
              <n-radio-button value="game">Game</n-radio-button>
            </n-radio-group>
          </n-form-item>

          <n-form-item v-if="mode !== 'story'">
            <template #label>
              Play As Different Character <span style="font-size: smaller">(Beta)</span>
              <n-popover trigger="hover" placement="bottom" style="max-width: 300px">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  If this is off, you play as the Commander (standard behaviour). If this is on, you can choose another character to control from the local profile database for Roleplay and Game modes.<br /><br />
                  Once a session starts, this setting is locked until you reset or load another session. <br /><br />
                  Please note that this feature is still in beta. You may experience issues such as NPCs interacting with your character using the Commander's honorifics and other unforeseen bugs. If you encounter any issues, please report them in the GitHub repo.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="useCustomPlayerCharacter" :disabled="playerCharacterSelectionLocked" />
          </n-form-item>

          <n-form-item v-if="mode !== 'story' && useCustomPlayerCharacter" label="Player Character">
            <n-select v-model:value="selectedPlayerCharacterName" :options="playerCharacterOptions" filterable :disabled="playerCharacterSelectionLocked" placeholder="Select character" />
          </n-form-item>

          <n-alert v-if="mode !== 'story' && playerCharacterSelectionLocked" type="info" style="margin-bottom: 12px" title=""> Player character selection is locked for the current session. Reset or load another session to change it. </n-alert>

          <n-form-item v-if="mode !== 'story'">
            <template #label>
              Realistic Mode <span style="font-size: smaller">(Experimental)</span>
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Prevents the user from forcing unrealistic actions or outcomes in the story, such as dictating NPC behaviour, specifying guaranteed outcomes, or performing physically impossible gestures.<br /><br />
                  Note that the user can still delete individual messages from the chatbox, and this mode can be disabled at any time.<br /><br />
                  Unavailable in Story Mode.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="realisticModeEnabled" />
          </n-form-item>

          <n-form-item>
            <template #label>
              God Mode
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div v-if="realisticModeEnabled">
                  In Realistic Mode, God Mode prevents the active player character from dying but does <strong>NOT</strong> prevent bad outcomes. The active player character can still lose fights, get injured, get captured, or fail — death is simply replaced with the nearest non-lethal outcome (e.g., captured, knocked unconscious, rescued).<br /><br />
                  Note that it is possible the model may still override this instruction. If this happens, simply delete the last messages of the story and try again.
                </div>
                <div v-else>
                  Prevents any action in the story from causing the active player character's death.<br /><br />
                  Note that it is possible the model may still override this instruction. If this happens, simply delete the last messages of the story and try again.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="godModeEnabled" />
          </n-form-item>
          <n-divider />

          <h4 class="settings-section-header accent-red">Interface & Audio</h4>
          <n-divider />
          <n-form-item v-if="showAdvancedSettings" :style="{ opacity: mobileOptimizationsDim }">
            <template #label>
              Low Power Mode
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Caps the animations to 30 frames per second, forces Asset Quality to <strong>Low</strong> and disables Animation Replay.<br /><br />
                  Useful for mobile devices to preserve battery and reduce heating.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="lowPowerMode" :disabled="mobileOptimizations" />
          </n-form-item>
          <n-form-item v-if="showAdvancedSettings">
            <template #label>
              Asset Quality
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  <strong>Low:</strong> Slightly worse quality and detail, but much better performance on low-end systems. Recommended for most devices.<br /><br />
                  <strong>High:</strong> Best visual quality, but uses more GPU resources and VRAM.
                </div>
              </n-popover>
            </template>
            <n-radio-group v-model:value="assetQuality" name="assetqualitygroup" :disabled="lowPowerMode" :style="{ opacity: lowPowerMode ? 0.5 : 1 }">
              <n-radio-button value="low">Low</n-radio-button>
              <n-radio-button value="high">High</n-radio-button>
            </n-radio-group>
          </n-form-item>

          <n-form-item :style="{ opacity: mobileOptimizationsDim }">
            <template #label>
              Chat Mode
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  <strong>Classic:</strong> More similar to a standard LLM interface, with a traditional chat layout.<br />Not available in Game Mode or if Mobile Optimizations are enabled.<br /><br />
                  <strong>NIKKE:</strong> Interface looks much more similar to the videogame, with overlay text and typewriter effects.
                </div>
              </n-popover>
            </template>
            <n-radio-group v-model:value="chatMode" name="chatmodegroup">
              <n-radio-button :disabled="mode === 'game' || mobileOptimizations" value="classic">Classic</n-radio-button>
              <n-radio-button value="nikke">NIKKE</n-radio-button>
            </n-radio-group>
          </n-form-item>

          <n-form-item>
            <template #label>
              Playback
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  <strong>Auto:</strong> Advances automatically.<br />
                  <strong>Manual:</strong> Click 'Next' to advance.
                </div>
              </n-popover>
            </template>
            <n-radio-group v-model:value="playbackMode" name="playbackgroup">
              <n-radio-button value="auto">Auto</n-radio-button>
              <n-radio-button value="manual">Manual</n-radio-button>
            </n-radio-group>
          </n-form-item>
          <n-form-item>
            <template #label>
              Yap Mode
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>Enables lip-sync animation when characters speak.</div>
              </n-popover>
            </template>
            <n-switch v-model:value="market.live2d.yapEnabled" />
          </n-form-item>

          <n-form-item :style="{ opacity: lowPowerOrMobileDim }">
            <template #label>
              Enable Animation Replay
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Allows you to click on a message to replay the animation and character associated with it.<br />
                  Slightly increases file sizes and local memory usage.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="enableAnimationReplay" :disabled="lowPowerMode || mobileOptimizations" />
          </n-form-item>
            <n-form-item v-if="showAdvancedSettings">
            <template #label>
              Enable Background Images <span style="font-size: smaller">(Experimental)</span>
              <n-popover trigger="hover" placement="bottom" style="max-width: 360px">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Displays a background image behind the Spine character, automatically selected by the AI based on the current scene and location.<br /><br />
                  <strong>Setup:</strong> Download the background image pack from the <em>Background Image Pack</em> button in the Live2D Viewer section, decompress the ZIP into a folder, then select that folder below.<br /><br />
                  Files are stored locally in memory and not actually uploaded. They are discarded when the page is closed or the option is turned off.<br /><br />
                  <strong style="color: #e88080">Warning:</strong> Enabling this increases memory and tokens usage while active.
                </div>
              </n-popover>
            </template>
            <n-switch :value="market.live2d.backgroundImagesEnabled" @update:value="onBackgroundImagesToggle" :disabled="lowPowerMode || mobileOptimizations" :style="{ opacity: lowPowerOrMobileDim }" />
          </n-form-item>
          <template v-if="showAdvancedSettings && market.live2d.backgroundImagesEnabled && !lowPowerMode">
            <n-form-item label="Background Folder">
              <div style="display: flex; align-items: center; gap: 8px; width: 100%">
                <n-button size="small" @click="triggerFolderPicker">Select Folder</n-button>
                <span v-if="backgroundFolderName" style="font-size: 12px; color: #aaa">{{ backgroundFolderName }} ({{ loadedBackgroundCount }}/{{ totalBackgroundCount }})</span>
                <span v-else style="font-size: 12px; color: #888">No folder selected</span>
              </div>
            </n-form-item>
            <input ref="folderInput" type="file" webkitdirectory style="display: none" @change="handleFolderSelection" />
          </template>

          <n-form-item :style="{ opacity: mobileOptimizationsDim }">
            <template #label>
              Text to Speech <span style="font-size: smaller">(Experimental)</span>
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Enables TTS using a local server.<br />
                  Supports AllTalk (XTTSv2), GPT-SoVits or Chatterbox.<br /><br />
                  Character voices must be in the appropriate voices folder.
                </div>
              </n-popover>
            </template>
            <n-switch v-model:value="ttsEnabled" :disabled="mobileOptimizations" />
          </n-form-item>

          <n-form-item label="TTS Provider" v-if="ttsEnabled">
            <n-select v-model:value="ttsProvider" :options="ttsProviderOptions" />
          </n-form-item>

          <n-form-item label="AllTalk Endpoint" v-if="ttsEnabled && ttsProvider === 'alltalk'">
            <n-input v-model:value="ttsEndpoint" placeholder="http://localhost:7851" />
          </n-form-item>

          <n-form-item label="GPT-SoVits Endpoint" v-if="ttsEnabled && ttsProvider === 'gptsovits'">
            <n-input v-model:value="gptSovitsEndpoint" placeholder="http://localhost:9880" />
          </n-form-item>

          <n-form-item v-if="ttsEnabled && ttsProvider === 'gptsovits'">
            <template #label>
              GPT-SoVits Base Path
              <n-popover trigger="hover" placement="bottom">
                <template #trigger>
                  <n-icon size="16" style="vertical-align: text-bottom; margin-left: 4px; cursor: help; color: #888">
                    <Help />
                  </n-icon>
                </template>
                <div>
                  Path to your GPT-SoVits installation folder.<br />
                  Voice files should be at: <code>{basePath}/voices/{character}/{character}.wav</code><br />
                  Prompt text at: <code>{basePath}/voices/{character}/{character}.txt</code>
                </div>
              </n-popover>
            </template>
            <n-input v-model:value="gptSovitsBasePath" placeholder="C:/GPT-SoVITS" />
          </n-form-item>

          <n-form-item label="Chatterbox Endpoint" v-if="ttsEnabled && ttsProvider === 'chatterbox'">
            <n-input v-model:value="chatterboxEndpoint" placeholder="http://localhost:4123" />
          </n-form-item>
          <n-divider />
          <h4 class="settings-section-header accent-orange">Support this feature!</h4>
          <n-divider />
          <div style="display: flex; justify-content: center; padding-bottom: 10px">
            <a href="https://ko-fi.com/rhystic1" target="_blank"><img height="36" style="border: 0px; height: 36px" src="https://storage.ko-fi.com/cdn/kofi6.png?v=6" border="0" alt="Buy Me a Coffee at ko-fi.com" /></a>
          </div>
        </n-form>
      </n-drawer-content>
    </n-drawer>

    <input type="file" ref="fileInput" style="display: none" accept=".json" @change="handleFileUpload" />
    <input type="file" ref="presetFileInput" style="display: none" accept=".json" @change="handlePresetFileUpload" />
    <input type="file" ref="firstTurnPresetFileInput" style="display: none" accept=".json" @change="handleFirstTurnPresetFileUpload" />

    <StoryGuideModal
      :showGuide="showGuide"
      :guidePage="guidePage"
      @update:showGuide="showGuide = $event"
      @update:guidePage="guidePage = $event"
      @close="closeGuide"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted, type Ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useMarket } from '@/stores/market'
import { Settings, Help, Save, Upload, TrashCan, Reset, Renew, Draggable, Maximize, TextScale, Bookmark, Document, OverflowMenuHorizontal, Send, Stop, Play, Close, ChevronRight } from '@vicons/carbon'
import { NIcon, NButton, NInput, NDrawer, NDrawerContent, NForm, NFormItem, NSelect, NSwitch, NPopover, NAlert, NSpin, NCheckbox, NTag, NModal, NPopconfirm } from 'naive-ui'
import localCharacterProfiles from '@/utils/json/characterProfiles.json'
import variantCharacterProfiles from '@/utils/json/characterProfilesVariants.json'
import backgroundImagesList from '@/utils/json/backgroundImages.json'
import loadingMessages from '@/utils/json/loadingMessages.json'
import prompts from '@/utils/json/prompts.json'
import { marked } from 'marked'
import { sanitizeActions, parseFallback, parseAIResponse, isWholeWordPresent, formatChoiceAsUserTurn, filterEchoedUserChoiceDialogueInGameMode, stripChoicesWhenNotGameMode, ensureGameModeChoicesFallback, calculateYapDuration, replayMessage as replayMessageUtil, getHonorific, createTypewriterController, getEffectiveCharacterProfiles, logDebug, generateSystemPrompt as generateSystemPromptUtil, injectAnimReasonIntoJsonTemplate, findCharacterByName, findCharacterIdByName, findCharacterByIdOrName } from '@/utils/chatUtils'
import { executeAiTurn } from '@/utils/chatRetryUtils'
import { attachStorySummary, attachTurnContext, buildFirstTurnHonorificsReminder, injectFirstTurnReminder } from '@/utils/chatAiCaller'
import { useStoryReminders } from '@/composables/useStoryReminders'
import { usePresets } from '@/composables/usePresets'
import { normalizeAiActionCharacterData } from '@/utils/aiActionNormalization'
import { formatBackgroundFolderLoadFeedback, resolveAiBackgroundSelection } from '@/utils/storyBackgroundUtils'
import { ttsEnabled, ttsEndpoint, ttsProvider, gptSovitsEndpoint, gptSovitsBasePath, chatterboxEndpoint, ttsProviderOptions, playTTS } from '@/utils/ttsUtils'
import { allowWebSearchFallback, usesPollinationsAutoFallback, webSearchFallbackHelpText, searchForCharacters, checkForSearchRequest as checkForSearchRequestUtil } from '@/utils/aiWebSearchUtils'
import { enrichActionsWithAnimations, summarizeChunk as summarizeChunkImpl, compactSummary as compactSummaryImpl, getFilteredAnimations, tokenUsageOptions, formatAnimationsForContext, openRouterSpeedOptions, normalizeOpenRouterSpeed, resolveOpenRouterTierSupport, handleTumblingWindowSummarization, rotateOpenCodeGoSessionId, type OpenRouterSpeed, type OpenRouterTierSupport } from '@/utils/llmUtils'
import { storyProviderOptions, parseStoryProviderId, listStoryModels, runStoryProvider, modelAfterRefresh, restoredModel, getReasoningEffortOptions, refetchesModelsWhenKeyChanges, providerUsesWiki, zaiKeyPlanOptions, parseZaiKeyPlan, type StoryProviderId, type StoryTask, type StoryRun, type ModelChoice, type ZaiKeyPlan } from '@/utils/storyProviders'
import { captureSpineCanvasPlacement, restoreSpineCanvasPlacement } from '@/utils/spineUtils'
import { isInteractiveOverlayTarget, isSpineCanvasAtPoint, getEventPoint } from '@/utils/overlayUtils'
import { initChatLayout, createDragHandlers, createResizeHandlers, createViewportHandlers } from '@/utils/windowUtils'
import { buildCharacterCatalog, getCharacterSelectOptions, getSkinOptionsForBase, getSkinOptionsForVariant, getSelectionForName, getSelectionValueForBase, parseSelectionValue, resolveCharacterIdFromInput, resolveRosterIdsFromPrompt, getCharacterDisplayName, getBaseCharacterDisplayName, getSelectedCharacterId, type StoryCharacterEntry } from '@/utils/storyCharacterUtils'
import { type PresetEntry, MAX_PRESETS as ROSTER_MAX_PRESETS } from '@/utils/rosterPresetUtils'
import { type FirstTurnPresetEntry, MAX_PRESETS as FIRST_TURN_MAX_PRESETS } from '@/utils/firstTurnPresetUtils'
import { getAnimationOverrides, resolveAnimationOverride, validateAnimationOverrides } from '@/utils/animationOverrideUtils'
import { choiceJumpTarget, counselingLineById, counselingLineToAction, loadCounselingCharacter, loadCounselingIndex, type CounselingMenuCharacter, type CounselingSession } from '@/utils/counselingScript'
import { attachCounselingScene, counselingSceneAnchor, parseCounselingSceneAnchor, type CounselingSceneAnchor } from '@/utils/counselingScene'
import { buildSessionExportData, downloadSessionFile, reconstructChatHistory, validateSessionSettings, adjustLastSummarizedIndex, validatePlayerCharacterState, applyValidatedSessionSettings } from '@/utils/sessionUtils'
import StoryGuideModal from '@/components/common/StoryGenerator/StoryGuideModal.vue'
import NikkeChatOverlay from '@/components/common/StoryGenerator/NikkeChatOverlay.vue'
import { loadSettingsFromStorage, MOBILE_OPTIMIZATIONS_STORAGE_KEY, MOBILE_OPTIMIZATIONS_PREV_KEY, DEBUG_MODE_STORAGE_KEY } from '@/utils/settingsUtils'
import { consumeModelReasoning, fingerprintText, resetModelReasoning } from '@/utils/aiReasoningUtils'

const market = useMarket()

const isCompactMobile = computed(() => market.globalParams.isMobileCompact)

// Computed opacity values for settings controlled by mobile optimizations / low power mode
const mobileOptimizationsDim = computed(() => mobileOptimizations.value ? 0.5 : 1)
const lowPowerOrMobileDim = computed(() => (lowPowerMode.value || mobileOptimizations.value) ? 0.5 : 1)

const STORY_GEN_LOW_POWER_STORAGE_KEY = 'nikke_story_gen_low_power_mode'
const STORY_GEN_LOW_POWER_DATASET_KEY = 'storyGenLowPower'
type AssetQualityMode = 'low' | 'high'

const pendingGameChoiceText = ref<string | null>(null)
const abortCurrentPlaybackForChoice = ref(false)

// State
const showSettings = ref(false)
const showGuide = ref(false)
const guidePage = ref(1)
const apiProvider = ref<StoryProviderId>('openrouter')
const apiKey = ref(localStorage.getItem('nikke_api_key') || '')
const localUrl = ref(localStorage.getItem('nikke_local_url') || 'http://localhost:5001/v1')
const localApiKey = ref(localStorage.getItem('nikke_local_api_key') || '')
const localModel = ref(localStorage.getItem('nikke_local_model') || '')
const localModelsLoading = ref(false)
const localModelsFetchFailed = ref(false)
const model = ref('')
const mode = ref('game')
const tokenUsage = ref('medium')
const reasoningEffort = ref(localStorage.getItem('nikke_reasoning_effort') || 'default')
const openRouterSpeed = ref<OpenRouterSpeed>(normalizeOpenRouterSpeed(localStorage.getItem('nikke_openrouter_speed')))
const zaiKeyPlan = ref<ZaiKeyPlan>(parseZaiKeyPlan(localStorage.getItem('nikke_zai_key_plan')))
const openRouterTierSupport = ref<OpenRouterTierSupport | null>(null)
const useCustomPlayerCharacter = ref(false)
const selectedPlayerCharacterName = ref('')

watch(reasoningEffort, (val) => {
  localStorage.setItem('nikke_reasoning_effort', val)
})

watch(openRouterSpeed, (val) => {
  localStorage.setItem('nikke_openrouter_speed', val)
})

watch(zaiKeyPlan, (val) => {
  localStorage.setItem('nikke_zai_key_plan', val)
})

watch(useCustomPlayerCharacter, (enabled) => {
  localStorage.setItem('nikke_player_character_use_custom', String(enabled))
  if (enabled) ensureValidSelectedPlayerCharacter()
})

watch(selectedPlayerCharacterName, (name) => {
  if (!name) return
  localStorage.setItem('nikke_player_character_name', name)
})

const reasoningEffortOptions = computed(() => getReasoningEffortOptions(apiProvider.value))
const modelSpeedOptions = computed(() => {
  const support = openRouterTierSupport.value
  if (!support || support.status !== 'known') {

    return openRouterSpeedOptions
  }

  return openRouterSpeedOptions.map((option) => {
    if (option.value === 'slow' && !support.flex) {

      return { ...option, disabled: true }
    }
    if (option.value === 'fast' && !support.priority) {

      return { ...option, disabled: true }
    }

    return option
  })
})

watch([apiProvider, model], async ([provider, modelId]) => {
  if (provider !== 'openrouter' || !modelId) {
    openRouterTierSupport.value = null

    return
  }

  const requestedModelId = modelId
  openRouterTierSupport.value = null
  const support = await resolveOpenRouterTierSupport(requestedModelId)
  if (apiProvider.value !== 'openrouter' || model.value !== requestedModelId) {

    return
  }

  openRouterTierSupport.value = support
}, { immediate: true })

watch([openRouterSpeed, openRouterTierSupport], () => {
  const support = openRouterTierSupport.value
  if (!support || support.status !== 'known') {

    return
  }
  if (openRouterSpeed.value === 'slow' && !support.flex) {
    openRouterSpeed.value = 'default'
  }
  if (openRouterSpeed.value === 'fast' && !support.priority) {
    openRouterSpeed.value = 'default'
  }
})
const enableContextCaching = ref(true)
const debugModeEnabled = ref(import.meta.env.DEV && localStorage.getItem(DEBUG_MODE_STORAGE_KEY) === 'true')
const playbackMode = ref('manual')
const godModeEnabled = ref(localStorage.getItem('nikke_god_mode_enabled') === 'true')
const realisticModeEnabled = ref(localStorage.getItem('nikke_realistic_mode_enabled') === 'true')
const userInput = ref('')
const isLoading = ref(false)
const counselingActive = ref(false)
const counselingScene = ref<CounselingSceneAnchor | null>(null)
const counselingPhase = ref<'playing' | 'ended' | null>(null)
let counselingToken = 0
let ignoreContinueUntil = 0
const isGenerating = ref(false)
const loadingStatus = ref('')
const isStopped = ref(false)
let activeAbortController: AbortController | null = null
const waitingForNext = ref(false)
const showRetry = ref(false)
const lastPrompt = ref('')
const storySummary = ref('')
const lastSummarizedIndex = ref(0)
const summarizationRetryPending = ref(false)
const summarizationAttemptCount = ref(0)
const summarizationLastError = ref<string | null>(null)
const summarizationSuccessCount = ref(0)
const summaryJustCompacted = ref(false)
const autoCompactSummaries = ref(true)
const autoCompactFrequency = ref(4)
const COMPACT_MIN_LENGTH = 1500
const compactFrequencyOptions = [
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4 (Default)', value: 4 },
  { label: '5', value: 5 },
  { label: '6', value: 6 }
]
const isLoadedSession = ref(false) // Flag to track if session was restored from file
let nextActionResolver: (() => void) | null = null
let yapTimeoutId: any = null
const chatHistory = ref<{ role: string; content: string; animation?: string; character?: string; speaking?: boolean; text?: string; background?: string | { key: string; variant?: string } }[]>([])
const characterProfiles = ref<Record<string, any>>({})
const characterProgression = ref<Record<string, any>>({})
const gameChoices = ref<{ text: string; type?: 'dialogue' | 'action'; label?: string }[]>([])
const pendingGameChoices = ref<{ text: string; type?: 'dialogue' | 'action'; label?: string }[]>([])
const choicesAwaitingReveal = ref(false)
const animationCache = ref<Record<string, string[]>>({})

// Number of conversational turns (user msg + following assistant/system msgs) to keep as
// overlap after summarization so the model retains immediate context.
const OVERLAP_TURNS = 3

// Story/Roleplay character roster
const characterCatalog = buildCharacterCatalog()
const counselingMenuEntries = ref<CounselingMenuCharacter[]>([])
const counselingIndexLoading = ref(false)
const counselingIndexError = ref<string | null>(null)
const loadingCounselingSessionId = ref<string | null>(null)
const openCounselingCharacterIds = ref<string[]>([])

const ensureCounselingIndexLoaded = async () => {
  if (counselingMenuEntries.value.length > 0 || counselingIndexLoading.value) return

  counselingIndexLoading.value = true
  counselingIndexError.value = null

  try {
    const index = await loadCounselingIndex()
    counselingMenuEntries.value = index.characters
  } catch (error) {
    console.error('Failed to load counseling index:', error)
    counselingIndexError.value = 'Failed to load counseling sessions. Please check your connection and try again.'
  } finally {
    counselingIndexLoading.value = false
  }
}
validateAnimationOverrides()
const rosterRows = ref<StoryCharacterEntry[]>([])
const showRosterList = ref(false)
const showMobileOverflowMenu = ref(false)
const showSummaryModal = ref(false)

const isCounselingCharacterOpen = (characterId: string) => openCounselingCharacterIds.value.includes(characterId)

const toggleCounselingCharacter = (characterId: string) => {
  if (isCounselingCharacterOpen(characterId)) {
    openCounselingCharacterIds.value = openCounselingCharacterIds.value.filter((id) => id !== characterId)

    return
  }

  openCounselingCharacterIds.value = openCounselingCharacterIds.value.concat(characterId)
}

const toggleMobileOverflowMenu = () => {
  showMobileOverflowMenu.value = !showMobileOverflowMenu.value
}

const closeMobileOverflowMenu = () => {
  showMobileOverflowMenu.value = false
}
const editableSummary = ref('')
const {
  showPresetsModal,
  activePresetTab,
  presets,
  editingPresetId,
  editingPresetName,
  deletePresetTarget,
  presetImportWarning,
  presetImportSuccess,
  presetFileInput,
  showSavingPresetInput,
  savingPresetName,
  firstTurnPresets,
  deleteFirstTurnPresetTarget,
  firstTurnPresetImportWarning,
  firstTurnPresetImportSuccess,
  firstTurnPresetFileInput,
  showSavingFirstTurnInput,
  savingFirstTurnName,
  formatPresetDate,
  formatSessionType,
  getPresetCharName,
  saveRosterAsPreset,
  confirmSavePreset: confirmSavePresetRaw,
  cancelSavePreset,
  startRename,
  confirmRename,
  deletePresetConfirm,
  deleteAllPresetsConfirm,
  triggerPresetImport,
  exportAllPresets,
  handlePresetFileUpload,
  confirmSaveFirstTurnPreset: confirmSaveFirstTurnPresetRaw,
  cancelSaveFirstTurnPreset,
  updateFirstTurnPresetEntry,
  deleteFirstTurnPresetConfirm,
  deleteAllFirstTurnPresetsConfirm,
  triggerFirstTurnPresetImport,
  exportAllFirstTurnPresets,
  handleFirstTurnPresetFileUpload
} = usePresets(characterCatalog)
watch([showPresetsModal, activePresetTab], ([isOpen, tab]) => {
  if (isOpen && tab === 'counseling') {
    void ensureCounselingIndexLoaded()
  }
})
const rosterOptions = computed(() => getCharacterSelectOptions(characterCatalog))
const isCommanderProfileKey = (name: string) => {
  const normalized = name.trim().toLowerCase()
  return normalized === 'commander' || normalized.startsWith('commander (')
}
const playerCharacterProfileCatalog = {
  ...(localCharacterProfiles as Record<string, any>),
  ...(variantCharacterProfiles as Record<string, any>)
}
const playerCharacterProfileNames = Object.keys(playerCharacterProfileCatalog)
  .filter((name) => !isCommanderProfileKey(name))
  .sort((a, b) => a.localeCompare(b))
const playerCharacterOptions = computed(() => playerCharacterProfileNames.map((name) => ({ label: name, value: name })))

const findPlayerCharacterProfileKey = (name?: string | null): string | null => {
  if (!name) return null
  const normalized = name.trim().toLowerCase()
  return playerCharacterProfileNames.find((key) => key.toLowerCase() === normalized) || null
}

const ensureValidSelectedPlayerCharacter = () => {
  const resolvedKey = findPlayerCharacterProfileKey(selectedPlayerCharacterName.value)
  if (resolvedKey) {
    selectedPlayerCharacterName.value = resolvedKey
    return
  }

  selectedPlayerCharacterName.value = playerCharacterProfileNames[0] || ''
}

const playerCharacterSelectionLocked = computed(() => chatHistory.value.some((msg) => msg.role === 'user' || msg.role === 'assistant'))
const resolvedPlayerCharacterKey = computed(() => findPlayerCharacterProfileKey(selectedPlayerCharacterName.value))
const selectedPlayerCharacterProfile = computed(() => {
  const resolvedKey = resolvedPlayerCharacterKey.value
  return resolvedKey ? playerCharacterProfileCatalog[resolvedKey] || null : null
})
const isCustomPlayerCharacterActive = computed(() => mode.value !== 'story' && useCustomPlayerCharacter.value && !!resolvedPlayerCharacterKey.value && !!selectedPlayerCharacterProfile.value)
const activePlayerCharacterName = computed(() => (isCustomPlayerCharacterActive.value ? resolvedPlayerCharacterKey.value! : 'Commander'))
const customPlayerSessionHasCommander = computed(() => {
  if (!isCustomPlayerCharacterActive.value) return false

  return chatHistory.value.some((msg) => msg.role === 'user' && isWholeWordPresent(msg.content, 'Commander'))
})
const playerCharacterAwareProfiles = computed<Record<string, any>>(() => {
  const merged = { ...characterProfiles.value }

  if (isCustomPlayerCharacterActive.value && resolvedPlayerCharacterKey.value && selectedPlayerCharacterProfile.value) {
    const existingKey = Object.keys(merged).find((key) => key.toLowerCase() === resolvedPlayerCharacterKey.value!.toLowerCase())
    if (!existingKey) {
      merged[resolvedPlayerCharacterKey.value] = selectedPlayerCharacterProfile.value
    }
  }

  if (customPlayerSessionHasCommander.value) {
    const existingKey = Object.keys(merged).find((key) => key.toLowerCase() === 'commander')
    if (!existingKey) {
      const commanderProfile = (localCharacterProfiles as Record<string, any>).Commander
      if (commanderProfile) {
        merged.Commander = commanderProfile
      }
    }
  }

  return merged
})

const availableRosterOptions = computed(() => {
  return rosterOptions.value.map((option) => {
    const isSelected = isCharacterInRoster(option.value)
    return {
      ...option,
      disabled: isSelected,
      class: isSelected ? 'character-option-disabled' : ''
    }
  })
})

// Settings
const showAdvancedSettings = ref(true)
watch(showAdvancedSettings, (val) => {
  if (!val) {
    reasoningEffort.value = 'default'
    openRouterSpeed.value = 'default'
  }
})

const lowContextMode = ref(false)
const lowContextModePrev = ref({ tokenUsage: '', autoCompactSummaries: false, autoCompactFrequency: 4 })
const lowPowerMode = ref(localStorage.getItem(STORY_GEN_LOW_POWER_STORAGE_KEY) === 'true')
const mobileOptimizations = ref(localStorage.getItem(MOBILE_OPTIMIZATIONS_STORAGE_KEY) === 'true')
// Prevents applyLowPowerModeState from running twice when mobile optimizations
// forces lowPowerMode (the watcher fires, but applyMobileOptimizationsState
// already explicitly called applyLowPowerModeState).
const isMobileDrivingLowPower = ref(false)
const enableAnimationReplay = ref(false)
const backgroundFolderName = ref('')
const folderInput = ref<HTMLInputElement | null>(null)
const loadedBackgroundCount = computed(() => market.live2d.backgroundImageMap.size)
const totalBackgroundCount = computed(() => (backgroundImagesList as string[]).length)
const selectedMessageIndex = ref<number | null>(null)
const originalHQAssets = ref(true)
const storyGenAssetQualityPreference = ref<AssetQualityMode>(localStorage.getItem('nikke_hq_assets') === 'false' ? 'low' : 'high')
const previousAssetQualityBeforeLowPower = ref<AssetQualityMode | null>(null)
const storyGenAnimationReplayPreference = ref(localStorage.getItem('nikke_enable_animation_replay') !== 'false')
const previousAnimationReplayBeforeLowPower = ref<boolean | null>(null)
const previousBackgroundImagesBeforeLowPower = ref<boolean | null>(null)

// NIKKE Mode State
const chatMode = ref(localStorage.getItem('nikke_chat_mode') || 'nikke')
const nikkeOverlayVisible = ref(false)
const nikkeOverlayPassthrough = ref(false)
const nikkeCurrentSpeaker = ref('')
const nikkeCurrentText = ref('')
const nikkeDisplayedText = ref('')
const isTyping = ref(false)
const nikkeSpeakerColor = ref('#ffffff')

// Typewriter controller (moved to utils). Instantiate a controller bound to the
// component's refs so we keep the interval state out of the component.
const { start: startTypewriter, stop: stopTypewriter } = createTypewriterController({ displayedRef: nikkeDisplayedText, currentTextRef: nikkeCurrentText, typingRef: isTyping })

const handleOverlayClick = (e: MouseEvent | TouchEvent) => {
  if (e && 'stopPropagation' in e) {
    if ('cancelable' in e && e.cancelable) e.preventDefault()
    e.stopPropagation()
  }

  // If in replay mode, close overlay and deselect
  if (selectedMessageIndex.value !== null) {
    if (isTyping.value) {
      stopTypewriter()
      return
    }
    nikkeOverlayVisible.value = false
    selectedMessageIndex.value = null
    return
  }

  // If choices are visible, clicking anywhere else should do nothing.
  if (gameChoices.value.length > 0) {
    return
  }

  // If choices are pending, require an extra click AFTER typewriter finishes.
  if (choicesAwaitingReveal.value) {
    if (isTyping.value) {
      stopTypewriter()
      return
    }

    if (pendingGameChoices.value.length > 0) {
      gameChoices.value = pendingGameChoices.value
      pendingGameChoices.value = []
      choicesAwaitingReveal.value = false
      loadingStatus.value = 'Waiting for choice...'
    }

    return
  }

  if (isTyping.value) {
    stopTypewriter()
  } else if (chatMode.value === 'nikke' && nikkeOverlayVisible.value) {
    nextAction()
  }
}

// NIKKE overlay: tap anywhere to advance, but never when interacting with the spine canvas.
const nikkeTapState = {
  startedOnSpineCanvas: false,
  startedOnInteractive: false,
  moved: false,
  startX: 0,
  startY: 0,
  multiTouch: false
}

let lastNikkeTouchTs = 0
let lastNikkeHandledTs = 0

const onNikkeGlobalStart = (e: MouseEvent | TouchEvent) => {
  if (chatMode.value !== 'nikke' || !nikkeOverlayVisible.value) return

  const { x, y, touches } = getEventPoint(e)
  nikkeTapState.startX = x
  nikkeTapState.startY = y
  nikkeTapState.moved = false
  nikkeTapState.multiTouch = touches >= 2

  const target = e.target
  nikkeTapState.startedOnInteractive = isInteractiveOverlayTarget(target)

  // Only pass-through if the finger starts on the actual canvas.
  nikkeTapState.startedOnSpineCanvas = typeof document !== 'undefined' && isSpineCanvasAtPoint(x, y)
  nikkeOverlayPassthrough.value = nikkeTapState.startedOnSpineCanvas

  if ('touches' in e) {
    lastNikkeTouchTs = Date.now()
  }
}

const onNikkeGlobalMove = (e: MouseEvent | TouchEvent) => {
  if (chatMode.value !== 'nikke' || !nikkeOverlayVisible.value) return
  if (!nikkeTapState.startedOnSpineCanvas) return

  const { x, y, touches } = getEventPoint(e)
  if (touches >= 2) {
    nikkeTapState.multiTouch = true
    nikkeTapState.moved = true
    return
  }

  const dx = Math.abs(x - nikkeTapState.startX)
  const dy = Math.abs(y - nikkeTapState.startY)
  if (dx > 6 || dy > 6) nikkeTapState.moved = true
}

const onNikkeGlobalEnd = (e: MouseEvent | TouchEvent) => {
  if (chatMode.value !== 'nikke' || !nikkeOverlayVisible.value) return

  // Always restore overlay hit-testing after the gesture.
  nikkeOverlayPassthrough.value = false

  // Ignore mouse events right after touch (mobile "ghost" mouse events).
  const now = Date.now()
  if (!('touches' in e) && now - lastNikkeTouchTs < 800) return

  // De-dupe rapid double-fires.
  if (now - lastNikkeHandledTs < 250) return
  lastNikkeHandledTs = now

  // Never advance if the gesture started on spine, or on an interactive overlay element.
  if (nikkeTapState.startedOnInteractive) return
  if (nikkeTapState.moved || nikkeTapState.multiTouch) return

  // Allow tap-to-advance on the spine canvas too (but only if it was a tap, not a drag/pinch).
  // If choices are visible, let the choice UI handle it.
  if (gameChoices.value.length > 0) return

  // Regression fix: a single tap should never both finish typing AND advance.
  if (isTyping.value) {
    stopTypewriter()
    return
  }

  handleOverlayClick(e)
}

// Window Management State
const chatPosition = ref({ x: 0, y: 0 })
const chatSize = ref({ width: 400, height: 600 })
const isDragging = ref(false)
const isResizing = ref(false)
const resizeDirection = ref('')
const dragOffset = ref({ x: 0, y: 0 })
const resizeStart = ref({ x: 0, y: 0, width: 0, height: 0, initialX: 0, initialY: 0 })

// Wrapper so the template doesn't need to pass Refs directly (auto-unwrap in templates
// would pass plain objects instead of Ref<WindowSize> / Ref<WindowPosition>).
const resetChatLayout = () => initChatLayout(chatSize, chatPosition, isCompactMobile.value)

// In compact/mobile mode the chat box is a fixed bottom overlay instead of a
// draggable desktop window, so we skip the pixel top/left/width/height bindings
// and only keep the CSS variables used by child components.
const chatContainerStyle = computed(() => {
  const cssVars = {
    '--chat-width': chatSize.value.width + 'px',
    '--chat-height': chatSize.value.height + 'px'
  }

  if (isCompactMobile.value) {
    return cssVars
  }

  return {
    top: chatPosition.value.y + 'px',
    left: chatPosition.value.x + 'px',
    width: chatSize.value.width + 'px',
    height: chatSize.value.height + 'px',
    bottom: 'auto',
    maxHeight: 'none',
    ...cssVars
  }
})

// Effective profiles = base profiles + progression overlays (personality + relationships only)
const effectiveCharacterProfiles = computed<Record<string, any>>(() => {
  return getEffectiveCharacterProfiles(playerCharacterAwareProfiles.value, characterProgression.value)
})
const chatHistoryRef = ref<HTMLElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const modelsByProvider = ref<Partial<Record<StoryProviderId, ModelChoice[]>>>({})
let refreshGeneration = 0
const isRestoring = ref(false)
const needsJsonReminder = ref(false)
const isDev = import.meta.env.DEV
const isDebugModeActive = computed(() => isDev && debugModeEnabled.value)

const {
  showRemindersDropdown,
  invalidJsonToggle,
  invalidJsonPersist,
  invalidJsonAuto,
  emptyActionsRetry,
  honorificsToggle,
  aiControllingUserToggle,
  narrationAndDialogueNotSplitToggle,
  wrongSpeechStylesToggle,
  incorrectAnimationsToggle,
  incorrectAnimationsPersist,
  incorrectSpeakerLabelingToggle,
  narrationAsDialogueToggle,
  wrongCharacterOnScreenToggle,
  npcUsingCommanderHonorificsToggle,
  commanderPresentButSilentToggle,
  getUserReminders: getUserRemindersFromComposable,
  clearRemindersAfterSuccess
} = useStoryReminders()

// Helper to set random loading message
const setRandomLoadingMessage = () => {
  loadingStatus.value = loadingMessages[Math.floor(Math.random() * loadingMessages.length)]
}

const modelOptions = computed(() => modelsByProvider.value[apiProvider.value] ?? [])

const localModelOptions = computed(() => modelsByProvider.value.local ?? [])

const providerRequiresApiKey = computed(() => apiProvider.value !== 'local')

const isApiKeyMissing = computed(() => providerRequiresApiKey.value && !apiKey.value.trim())

const computedUsesWikiFetch = computed(() => providerUsesWiki(apiProvider.value, model.value))

const computedUsesPollinationsAutoFallback = computed(() => usesPollinationsAutoFallback(apiProvider.value, model.value))

const computedWebSearchFallbackHelpText = computed(() => webSearchFallbackHelpText(computedUsesWikiFetch.value, computedUsesPollinationsAutoFallback.value))

const isCompactSummaryDisabled = computed(() => {
  return isApiKeyMissing.value || isLoading.value || tokenUsage.value === 'goddess' || summaryJustCompacted.value || storySummary.value.length < COMPACT_MIN_LENGTH || (summarizationSuccessCount.value === 0 && !storySummary.value)
})

const getApiKeyForProvider = (id: StoryProviderId) => (id === 'local' ? localApiKey.value : apiKey.value)

const getModelForProvider = (id: StoryProviderId) => (id === 'local' ? localModel.value : model.value)

const setModelForProvider = (id: StoryProviderId, value: string) => {
  if (id === 'local') {
    localModel.value = value
  } else {
    model.value = value
  }
}

const onUpdateLocalModel = (val: string | null) => {
  localModel.value = val ?? ''
}

const currentRun = (messages: { role: string; content: string }[], task: StoryTask): StoryRun => {
  return {
    messages,
    apiKey: getApiKeyForProvider(apiProvider.value),
    model: apiProvider.value === 'local' ? localModel.value.trim() || undefined : model.value,
    modeIsGame: mode.value === 'game',
    reasoningEffort: reasoningEffort.value,
    enableContextCaching: enableContextCaching.value,
    includeAnimReason: isDebugModeActive.value,
    includeReasoning: isDebugModeActive.value && reasoningEffort.value !== 'none',
    allowWebSearchFallback: allowWebSearchFallback.value,
    signal: activeAbortController?.signal,
    enableWebSearch: task === 'native',
    openRouterSpeed: openRouterSpeed.value,
    zaiKeyPlan: zaiKeyPlan.value,
    localUrl: localUrl.value,
    prompts
  }
}

let localModelsRefreshTimer: ReturnType<typeof setTimeout> | null = null

const refreshModels = async (id: StoryProviderId, current: string | undefined): Promise<void> => {
  if (id === 'local') {
    if (localModelsRefreshTimer) {
      clearTimeout(localModelsRefreshTimer)
      localModelsRefreshTimer = null
    }
    localModelsLoading.value = true
  }

  const generation = ++refreshGeneration
  try {
    const listed = await listStoryModels(id, getApiKeyForProvider(id).trim() || undefined, id === 'local' ? { localUrl: localUrl.value } : undefined)
    if (generation !== refreshGeneration) {
      return
    }
    if (id === 'local') {
      localModelsFetchFailed.value = !listed.ok
      if (!listed.ok) {
        modelsByProvider.value = { ...modelsByProvider.value, local: [] }
      }
    }
    if (listed.ok) {
      modelsByProvider.value = { ...modelsByProvider.value, [id]: listed.choices }
    }
    if (apiProvider.value !== id || !listed.ok) {
      return
    }

    setModelForProvider(id, modelAfterRefresh(id, current, listed.choices))
  } finally {
    if (id === 'local' && (generation === refreshGeneration || apiProvider.value !== 'local')) {
      localModelsLoading.value = false
    }
  }
}

const scheduleLocalModelsRefresh = () => {
  if (apiProvider.value !== 'local') {
    return
  }
  if (localModelsRefreshTimer) {
    clearTimeout(localModelsRefreshTimer)
  }
  localModelsRefreshTimer = setTimeout(() => {
    localModelsRefreshTimer = null
    if (apiProvider.value === 'local') {
      void refreshModels('local', localModel.value || undefined)
    }
  }, 400)
}

const ensureApiKeyForCurrentProvider = () => {
  if (!isApiKeyMissing.value) {
    return true
  }

  showSettings.value = true
  loadingStatus.value = 'Please enter API Key in settings.'
  return false
}

const syncStoryGenLowPowerDataset = () => {
  if (typeof document === 'undefined') return

  if (lowPowerMode.value && market.route.name === 'story-gen') {
    document.body.dataset[STORY_GEN_LOW_POWER_DATASET_KEY] = 'true'
  } else {
    delete document.body.dataset[STORY_GEN_LOW_POWER_DATASET_KEY]
  }
}

const applyStoryGenAssetQuality = (quality: AssetQualityMode) => {
  market.live2d.HQassets = quality === 'high'
}

const applyLowPowerModeState = (enabled: boolean) => {
  syncStoryGenLowPowerDataset()

  if (enabled) {
    previousAssetQualityBeforeLowPower.value ??= storyGenAssetQualityPreference.value
    previousAnimationReplayBeforeLowPower.value ??= storyGenAnimationReplayPreference.value
    previousBackgroundImagesBeforeLowPower.value ??= market.live2d.backgroundImagesEnabled
    applyStoryGenAssetQuality('low')
    enableAnimationReplay.value = false
    if (market.live2d.backgroundImagesEnabled) {
      market.live2d.backgroundImagesEnabled = false
      market.live2d.clearBackgroundImages()
      backgroundFolderName.value = ''
      localStorage.setItem('nikke_background_images_enabled', 'false')
    }
    return
  }

  const restoredQuality = previousAssetQualityBeforeLowPower.value ?? storyGenAssetQualityPreference.value
  const restoredAnimationReplay = previousAnimationReplayBeforeLowPower.value ?? storyGenAnimationReplayPreference.value
  const restoredBackgroundImages = previousBackgroundImagesBeforeLowPower.value ?? false
  previousAssetQualityBeforeLowPower.value = null
  previousAnimationReplayBeforeLowPower.value = null
  previousBackgroundImagesBeforeLowPower.value = null
  applyStoryGenAssetQuality(restoredQuality)
  enableAnimationReplay.value = restoredAnimationReplay
  market.live2d.backgroundImagesEnabled = restoredBackgroundImages
  if (!restoredBackgroundImages) {
    market.live2d.clearBackgroundImages()
    backgroundFolderName.value = ''
  }
  localStorage.setItem('nikke_background_images_enabled', String(restoredBackgroundImages))
}

const loadMobileOptimizationsPrev = (): { lowPowerMode: boolean; ttsEnabled: boolean; chatMode: string } | null => {
  try {
    const raw = localStorage.getItem(MOBILE_OPTIMIZATIONS_PREV_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const applyMobileOptimizationsState = (enabled: boolean) => {
  if (enabled) {
    // Persist current values so they survive page reloads
    localStorage.setItem(MOBILE_OPTIMIZATIONS_PREV_KEY, JSON.stringify({
      lowPowerMode: lowPowerMode.value,
      ttsEnabled: ttsEnabled.value,
      chatMode: chatMode.value
    }))
    isMobileDrivingLowPower.value = true
    lowPowerMode.value = true
    ttsEnabled.value = false
    chatMode.value = 'nikke'
    // Explicitly apply low-power side effects — don't rely on the watcher
    applyLowPowerModeState(true)
    isMobileDrivingLowPower.value = false
  } else {
    const prev = loadMobileOptimizationsPrev()
    localStorage.removeItem(MOBILE_OPTIMIZATIONS_PREV_KEY)
    if (prev) {
      chatMode.value = prev.chatMode
      ttsEnabled.value = prev.ttsEnabled
      lowPowerMode.value = prev.lowPowerMode
    }
    // Explicitly restore low-power state. Even if lowPowerMode didn't change
    // (so the watcher won't fire), we still need to restore asset quality, etc.
    applyLowPowerModeState(prev?.lowPowerMode ?? false)
  }
}

const assetQuality = computed({
  get: (): AssetQualityMode => (lowPowerMode.value ? 'low' : storyGenAssetQualityPreference.value),
  set: (val: string) => {
    const normalizedValue: AssetQualityMode = val === 'high' ? 'high' : 'low'
    storyGenAssetQualityPreference.value = normalizedValue

    if (!lowPowerMode.value) {
      applyStoryGenAssetQuality(normalizedValue)
    }
  }
})

const getCharacterBaseFromSelection = (selection: string): string | null => {
  const parsed = parseSelectionValue(selection)
  if (!parsed) return null
  if (parsed.type === 'base') return parsed.baseName
  if (parsed.type === 'variant') {
    // For variants, get the base name from the variant name
    const variantName = characterCatalog.idToName[parsed.variantId]
    if (variantName && variantName.includes(':')) {
      return variantName.split(':')[0].trim()
    }
    return variantName
  }
  return null
}

const isCharacterInRoster = (selection: string): boolean => {
  const baseName = getCharacterBaseFromSelection(selection)
  if (!baseName) return false

  return rosterRows.value.some((row) => {
    const rowBase = getCharacterBaseFromSelection(row.selection)
    return rowBase && rowBase.toLowerCase() === baseName.toLowerCase()
  })
}

const ensureRosterEntry = (selection: string, skinId: string | undefined, source: 'user' | 'ai') => {
  // Check if character is already in roster (any skin)
  if (isCharacterInRoster(selection)) {
    return null
  }
  const entry: StoryCharacterEntry = {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    selection,
    skinId,
    source
  }
  rosterRows.value.push(entry)

  // Log animation overrides for the newly added character
  const charId = getSelectedCharacterId(entry, characterCatalog)
  if (charId) {
    const overrides = getAnimationOverrides(charId)
    if (overrides.length > 0) {
      logDebug(`[Chat] Animation overrides for ${charId}:`, overrides)
    }
  }

  return entry
}

const addRosterRow = () => {
  if (characterCatalog.baseNames.length === 0) return

  // Find first base character not already in roster
  for (const baseName of characterCatalog.baseNames) {
    const selection = getSelectionValueForBase(baseName)
    if (!isCharacterInRoster(selection)) {
      ensureRosterEntry(selection, undefined, 'user')
      return
    }
  }
  // All characters already in roster
}

const removeRosterRow = (entry: StoryCharacterEntry) => {
  rosterRows.value = rosterRows.value.filter((row) => row.key !== entry.key)
}

const updateRosterSelection = (entry: StoryCharacterEntry, selection: string) => {
  // Prevent selecting a character that's already in the roster
  if (isCharacterInRoster(selection)) {
    return
  }
  entry.selection = selection
  entry.skinId = undefined
}

const updateRosterSkin = (entry: StoryCharacterEntry, skinId: string) => {
  entry.skinId = skinId
}

const getSkinOptionsForEntry = (entry: StoryCharacterEntry) => {
  const parsed = parseSelectionValue(entry.selection)
  if (!parsed) return []
  if (parsed.type === 'base') return getSkinOptionsForBase(characterCatalog, parsed.baseName)
  if (parsed.type === 'variant') return getSkinOptionsForVariant(characterCatalog, parsed.variantId)
  return []
}

const syncRosterFromProfiles = (names: string[], source: 'ai' | 'user') => {
  for (const name of names) {
    const selectionInfo = getSelectionForName(name, characterCatalog)
    if (!selectionInfo) continue
    const parsed = parseSelectionValue(selectionInfo.selection)
    let skinId = selectionInfo.skinId
    if (!skinId && parsed?.type === 'base') {
      skinId = getSkinOptionsForBase(characterCatalog, parsed.baseName)[0]?.value
    } else if (!skinId && parsed?.type === 'variant') {
      skinId = getSkinOptionsForVariant(characterCatalog, parsed.variantId)[0]?.value
    }
    ensureRosterEntry(selectionInfo.selection, skinId, source)
  }
}

const syncRosterFromPrompt = (prompt: string) => {
  const foundIds = resolveRosterIdsFromPrompt(prompt, characterCatalog)
  if (!foundIds || foundIds.length === 0) return
  for (const id of foundIds) {
    const selectionInfo = getSelectionForName(characterCatalog.idToName[id] || id, characterCatalog)
    if (!selectionInfo) continue
    const parsed = parseSelectionValue(selectionInfo.selection)
    let skinId = selectionInfo.skinId
    if (!skinId && parsed?.type === 'base') {
      skinId = getSkinOptionsForBase(characterCatalog, parsed.baseName)[0]?.value
    } else if (!skinId && parsed?.type === 'variant') {
      skinId = getSkinOptionsForVariant(characterCatalog, parsed.variantId)[0]?.value
    }
    ensureRosterEntry(selectionInfo.selection, skinId, 'user')
  }
}

const confirmSavePreset = () => confirmSavePresetRaw(rosterRows.value)

const saveFirstTurnAsPreset = () => {
  showSavingFirstTurnInput.value = true
  savingFirstTurnName.value = ''
}

const confirmSaveFirstTurnPreset = () => confirmSaveFirstTurnPresetRaw(
  userInput.value,
  isCustomPlayerCharacterActive.value,
  resolvedPlayerCharacterKey.value,
  rosterRows.value,
  mode.value as 'roleplay' | 'story' | 'game'
)

const loadPreset = (preset: PresetEntry) => {
  if (!preset || !preset.roster) return
  rosterRows.value = [...preset.roster]
  showPresetsModal.value = false
}

const loadFirstTurnPreset = (preset: FirstTurnPresetEntry) => {
  if (!preset || !preset.message) return
  userInput.value = preset.message
  if (preset.playAsDifferentCharacter && preset.playerCharacterName) {
    useCustomPlayerCharacter.value = true
    selectedPlayerCharacterName.value = preset.playerCharacterName
    ensureValidSelectedPlayerCharacter()
    if (!findPlayerCharacterProfileKey(selectedPlayerCharacterName.value)) {
      useCustomPlayerCharacter.value = false
      selectedPlayerCharacterName.value = ''
    }
  } else {
    useCustomPlayerCharacter.value = false
    selectedPlayerCharacterName.value = ''
  }
  if (preset.roster && Array.isArray(preset.roster) && preset.roster.length > 0) {
    rosterRows.value = [...preset.roster]
  }
  showPresetsModal.value = false
}

interface FirstTurnEditForm {
  name: string
  message: string
  sessionType: 'roleplay' | 'story' | 'game'
  playAsDifferentCharacter: boolean
  playerCharacterName: string
}

const showFirstTurnEditModal = ref(false)
const editingFirstTurnPresetId = ref<string | null>(null)
const firstTurnEditForm = ref<FirstTurnEditForm>({
  name: '',
  message: '',
  sessionType: 'roleplay',
  playAsDifferentCharacter: false,
  playerCharacterName: ''
})

const resetFirstTurnEditForm = () => {
  firstTurnEditForm.value = {
    name: '',
    message: '',
    sessionType: 'roleplay',
    playAsDifferentCharacter: false,
    playerCharacterName: ''
  }
  editingFirstTurnPresetId.value = null
}

const openFirstTurnEditModal = (preset: FirstTurnPresetEntry) => {
  if (!preset) return
  editingFirstTurnPresetId.value = preset.id
  firstTurnEditForm.value = {
    name: preset.name,
    message: preset.message,
    sessionType: preset.sessionType || 'roleplay',
    playAsDifferentCharacter: !!preset.playAsDifferentCharacter,
    playerCharacterName: preset.playerCharacterName || ''
  }
  showFirstTurnEditModal.value = true
}

const confirmFirstTurnEdit = () => {
  const id = editingFirstTurnPresetId.value
  if (!id) return
  const form = firstTurnEditForm.value
  const trimmedName = form.name.trim()
  const trimmedMessage = form.message.trim()
  if (!trimmedMessage || !trimmedName) return
  const updates: Parameters<typeof updateFirstTurnPresetEntry>[1] = {
    name: trimmedName,
    message: trimmedMessage,
    sessionType: form.sessionType
  }
  if (form.playAsDifferentCharacter) {
    const resolvedKey = findPlayerCharacterProfileKey(form.playerCharacterName)
    if (!resolvedKey) {
      market.message.getMessage().warning('Selected player character is not in the profile database. Save as Commander instead.')
    }
    updates.playAsDifferentCharacter = true
    updates.playerCharacterName = resolvedKey || form.playerCharacterName.trim()
  } else {
    updates.playAsDifferentCharacter = false
  }
  updateFirstTurnPresetEntry(id, updates)
  showFirstTurnEditModal.value = false
  resetFirstTurnEditForm()
}

const cancelFirstTurnEdit = () => {
  showFirstTurnEditModal.value = false
  resetFirstTurnEditForm()
}

// Watchers
watch(chatMode, (newVal) => {
  if (newVal === 'classic' && (mode.value === 'game' || mobileOptimizations.value)) {
    chatMode.value = 'nikke'
    return
  }
  localStorage.setItem('nikke_chat_mode', newVal)
})

watch(apiKey, async (newVal) => {
  localStorage.setItem('nikke_api_key', newVal)
  if (apiProvider.value === 'local' || !refetchesModelsWhenKeyChanges(apiProvider.value)) {
    return
  }

  await refreshModels(apiProvider.value, model.value || undefined)
})

watch(localUrl, (newVal) => {
  localStorage.setItem('nikke_local_url', newVal)
  scheduleLocalModelsRefresh()
})

watch(localApiKey, (newVal) => {
  localStorage.setItem('nikke_local_api_key', newVal)
  scheduleLocalModelsRefresh()
})

watch(localModel, (newVal) => {
  localStorage.setItem('nikke_local_model', newVal)
})

watch(allowWebSearchFallback, (newVal) => {
  localStorage.setItem('nikke_allow_web_search_fallback', String(newVal))
})

watch(computedUsesWikiFetch, (newVal) => {
  if (newVal) {
    allowWebSearchFallback.value = true
  }
})

watch(computedUsesPollinationsAutoFallback, (newVal) => {
  if (newVal) {
    allowWebSearchFallback.value = true
  }
})

watch(mode, (newVal) => {
  localStorage.setItem('nikke_mode', newVal)
  // If switching to Game mode, ensure chatMode is not 'classic'
  if (newVal === 'game' && chatMode.value === 'classic') {
    chatMode.value = 'nikke'
  }
  // If switching to Story mode, disable Realistic Mode
  if (newVal === 'story') {
    realisticModeEnabled.value = false
  }
})

watch(tokenUsage, (newVal) => {
  localStorage.setItem('nikke_token_usage', newVal)
})

watch(enableContextCaching, (newVal) => {
  localStorage.setItem('nikke_enable_context_caching', String(newVal))
})

watch(debugModeEnabled, (val) => {
  if (import.meta.env.DEV) localStorage.setItem(DEBUG_MODE_STORAGE_KEY, String(val))
})

watch(lowContextMode, (val) => {
  if (val) {
    lowContextModePrev.value = {
      tokenUsage: tokenUsage.value,
      autoCompactSummaries: autoCompactSummaries.value,
      autoCompactFrequency: autoCompactFrequency.value
    }
    tokenUsage.value = 'low'
    autoCompactSummaries.value = true
    autoCompactFrequency.value = 2
  } else {
    tokenUsage.value = lowContextModePrev.value.tokenUsage
    autoCompactSummaries.value = lowContextModePrev.value.autoCompactSummaries
    autoCompactFrequency.value = lowContextModePrev.value.autoCompactFrequency
  }
})

watch(lowPowerMode, (enabled) => {
  if (isMobileDrivingLowPower.value) return
  if (!enabled && mobileOptimizations.value) {
    lowPowerMode.value = true
    return
  }
  localStorage.setItem(STORY_GEN_LOW_POWER_STORAGE_KEY, String(enabled))
  applyLowPowerModeState(enabled)
})

watch(mobileOptimizations, (enabled) => {
  localStorage.setItem(MOBILE_OPTIMIZATIONS_STORAGE_KEY, String(enabled))
  applyMobileOptimizationsState(enabled)
})

watch(enableAnimationReplay, (newVal) => {
  if (!lowPowerMode.value && !mobileOptimizations.value) {
    storyGenAnimationReplayPreference.value = newVal
  }
  localStorage.setItem('nikke_enable_animation_replay', String(newVal))
})

watch(playbackMode, (newVal) => {
  localStorage.setItem('nikke_playback_mode', newVal)
})

watch(ttsEnabled, (newVal) => {
  if (newVal && mobileOptimizations.value) {
    ttsEnabled.value = false
    return
  }
  localStorage.setItem('nikke_tts_enabled', String(newVal))
})

watch(ttsEndpoint, (newVal) => {
  localStorage.setItem('nikke_tts_endpoint', newVal)
})

watch(ttsProvider, (newVal) => {
  localStorage.setItem('nikke_tts_provider', newVal)
})

watch(gptSovitsEndpoint, (newVal) => {
  localStorage.setItem('nikke_gptsovits_endpoint', newVal)
})

watch(gptSovitsBasePath, (newVal) => {
  localStorage.setItem('nikke_gptsovits_basepath', newVal)
})

watch(chatterboxEndpoint, (newVal) => {
  localStorage.setItem('nikke_chatterbox_endpoint', newVal)
})

watch(godModeEnabled, (newVal) => {
  localStorage.setItem('nikke_god_mode_enabled', String(newVal))
})

watch(realisticModeEnabled, (newVal) => {
  localStorage.setItem('nikke_realistic_mode_enabled', String(newVal))
})

watch(autoCompactSummaries, (newVal) => {
  localStorage.setItem('nikke_auto_compact_summaries', String(newVal))
})

watch(autoCompactFrequency, (newVal) => {
  localStorage.setItem('nikke_auto_compact_frequency', String(newVal))
})

watch(model, (newVal) => {
  if (newVal) localStorage.setItem('nikke_model', newVal)
})

watch(
  () => market.live2d.yapEnabled,
  (newVal) => {
    localStorage.setItem('nikke_yap_enabled', String(newVal))
  }
)

watch(
  () => market.live2d.HQassets,
  (newVal) => {
    if (!lowPowerMode.value) {
      const nextPreference: AssetQualityMode = newVal ? 'high' : 'low'
      storyGenAssetQualityPreference.value = nextPreference
      localStorage.setItem('nikke_hq_assets', String(newVal))
    }
    market.live2d.triggerResetPlacement()
  }
)

watch(
  () => market.route.name,
  () => {
    syncStoryGenLowPowerDataset()
  }
)

// Cache animations when they're loaded for any character
watch(
  () => market.live2d.animations,
  (animations) => {
    const currentId = market.live2d.current_id
    if (!currentId || !animations || animations.length === 0) return

    const existing = animationCache.value[currentId]
    if (existing && existing.length >= animations.length) {
      logDebug(`[AnimationCache] Skipping cache update for ${currentId}: existing has ${existing.length}, new has ${animations.length}`)
      return
    }

    animationCache.value[currentId] = [...animations]
    logDebug(`[AnimationCache] Cached ${animations.length} animations for ${currentId}`)
  },
  { deep: true }
)

watch(apiProvider, async (id) => {
  localStorage.setItem('nikke_api_provider', id)

  if (isRestoring.value) {
    return
  }

  reasoningEffort.value = 'default'
  await refreshModels(id, getModelForProvider(id) || undefined)
})

const checkGuide = () => {
  const seen = localStorage.getItem('chat-guide-seen')

  if (!seen) {
    showGuide.value = true
    guidePage.value = 1
  }
}

const closeGuide = () => {
  showGuide.value = false
  guidePage.value = 1
  localStorage.setItem('chat-guide-seen', 'true')
}

const initializeSettings = async () => {
  isRestoring.value = true

  // Load all simple settings from localStorage
  const stored = loadSettingsFromStorage()

  storyGenAssetQualityPreference.value = stored.hqAssets === false ? 'low' : 'high'

  if (stored.mode !== undefined) mode.value = stored.mode
  if (stored.playbackMode !== undefined) playbackMode.value = stored.playbackMode
  if (stored.yapEnabled !== undefined) market.live2d.yapEnabled = stored.yapEnabled
  applyStoryGenAssetQuality((lowPowerMode.value || mobileOptimizations.value) ? 'low' : storyGenAssetQualityPreference.value)
  if (stored.ttsEnabled !== undefined && !mobileOptimizations.value) ttsEnabled.value = stored.ttsEnabled
  if (stored.ttsEndpoint !== undefined) ttsEndpoint.value = stored.ttsEndpoint
  if (stored.ttsProvider !== undefined) ttsProvider.value = stored.ttsProvider
  if (stored.gptSovitsEndpoint !== undefined) gptSovitsEndpoint.value = stored.gptSovitsEndpoint
  if (stored.gptSovitsBasePath !== undefined) gptSovitsBasePath.value = stored.gptSovitsBasePath
  if (stored.chatterboxEndpoint !== undefined) chatterboxEndpoint.value = stored.chatterboxEndpoint
  if (stored.tokenUsage !== undefined) tokenUsage.value = stored.tokenUsage
  if (stored.enableContextCaching !== undefined) enableContextCaching.value = stored.enableContextCaching
  if (isDev && stored.debugMode !== undefined) debugModeEnabled.value = stored.debugMode
  if (stored.autoCompactSummaries !== undefined) autoCompactSummaries.value = stored.autoCompactSummaries
  if (stored.autoCompactFrequency !== undefined) autoCompactFrequency.value = stored.autoCompactFrequency
  if (stored.playerCharacterUseCustom !== undefined) useCustomPlayerCharacter.value = stored.playerCharacterUseCustom
  if (stored.playerCharacterName !== undefined) selectedPlayerCharacterName.value = stored.playerCharacterName
  ensureValidSelectedPlayerCharacter()
  if (stored.enableAnimationReplay !== undefined) {
    storyGenAnimationReplayPreference.value = stored.enableAnimationReplay
  }
  enableAnimationReplay.value = (lowPowerMode.value || mobileOptimizations.value) ? false : storyGenAnimationReplayPreference.value

  if (stored.backgroundImagesEnabled !== undefined && !mobileOptimizations.value) {
    market.live2d.backgroundImagesEnabled = stored.backgroundImagesEnabled
  }

  if (stored.apiProvider) {
    const id = parseStoryProviderId(stored.apiProvider)
    if (id) {
      apiProvider.value = id
      const savedProviderModel = id === 'local' ? localModel.value || undefined : stored.model
      if (id === 'local') {
        localModelsLoading.value = true
      }
      try {
        const listed = await listStoryModels(id, getApiKeyForProvider(id).trim() || undefined, id === 'local' ? { localUrl: localUrl.value } : undefined)
        if (id === 'local') {
          localModelsFetchFailed.value = !listed.ok
        }
        if (listed.ok) {
          modelsByProvider.value = { ...modelsByProvider.value, [id]: listed.choices }
          const decision = restoredModel(id, savedProviderModel, listed.choices)
          if (decision.model) setModelForProvider(id, decision.model)
          if (decision.warning) console.warn(decision.warning)
        } else {
          if (id === 'local') {
            modelsByProvider.value = { ...modelsByProvider.value, local: [] }
          }
          if (savedProviderModel) {
            setModelForProvider(id, savedProviderModel)
          }
        }
      } finally {
        if (id === 'local') {
          localModelsLoading.value = false
        }
      }
    }
  }

  if (!modelsByProvider.value[apiProvider.value]) {
    await refreshModels(apiProvider.value, getModelForProvider(apiProvider.value) || undefined)
  }

  if (mobileOptimizations.value) {
    applyMobileOptimizationsState(true)
  }

  await nextTick()
  isRestoring.value = false
}

const handleBeforeUnload = (e: BeforeUnloadEvent) => {
  if (chatHistory.value.length > 0) {
    e.preventDefault()
    e.returnValue = ''
  }
}

const { startDrag } = createDragHandlers({ chatPosition, chatSize, isDragging, dragOffset })
const { startResize } = createResizeHandlers({ chatPosition, chatSize, isResizing, resizeDirection, resizeStart })
const { restoreViewportZoom, preventMobileZoomOnThisView, lockMobilePageScroll, unlockMobilePageScroll } = createViewportHandlers()

const handleResize = () => {
  // Ensure window stays in bounds on resize and re-layout if compact mode changes
  const { innerWidth, innerHeight } = window
  if (chatPosition.value.x + chatSize.value.width > innerWidth) {
    chatPosition.value.x = Math.max(0, innerWidth - chatSize.value.width)
  }
  if (chatPosition.value.y + chatSize.value.height > innerHeight) {
    chatPosition.value.y = Math.max(0, innerHeight - chatSize.value.height)
  }
}

const onDocumentClickForOverflowMenu = (e: MouseEvent) => {
  const target = e.target as HTMLElement
  if (!target.closest('.mobile-overflow-inline')) {
    showMobileOverflowMenu.value = false
  }
}

onMounted(() => {
  originalHQAssets.value = market.live2d.HQassets
  checkGuide()
  initializeSettings()
  initChatLayout(chatSize, chatPosition, isCompactMobile.value)
  window.addEventListener('beforeunload', handleBeforeUnload)

  preventMobileZoomOnThisView()
  lockMobilePageScroll()

  // Global "tap anywhere" for NIKKE overlay (but keep spine interactions intact)
  document.addEventListener('touchstart', onNikkeGlobalStart as any, { passive: true })
  document.addEventListener('touchmove', onNikkeGlobalMove as any, { passive: true })
  document.addEventListener('touchend', onNikkeGlobalEnd as any, { passive: true })
  document.addEventListener('mousedown', onNikkeGlobalStart as any)
  document.addEventListener('mousemove', onNikkeGlobalMove as any)
  document.addEventListener('mouseup', onNikkeGlobalEnd as any)

  window.addEventListener('resize', handleResize)
  document.addEventListener('click', onDocumentClickForOverflowMenu)

  // Re-layout when compact mode toggles (device rotation, resize across threshold)
  watch(isCompactMobile, () => {
    window.setTimeout(() => {
      resetChatLayout()
    }, 100)
  })

  syncStoryGenLowPowerDataset()
})

onUnmounted(() => {
  if (localModelsRefreshTimer) {
    clearTimeout(localModelsRefreshTimer)
    localModelsRefreshTimer = null
  }
  delete document.body.dataset[STORY_GEN_LOW_POWER_DATASET_KEY]
  market.live2d.HQassets = originalHQAssets.value
  window.removeEventListener('beforeunload', handleBeforeUnload)
  window.removeEventListener('resize', handleResize)
  document.removeEventListener('click', onDocumentClickForOverflowMenu)
  unlockMobilePageScroll()
  restoreViewportZoom()

  document.removeEventListener('touchstart', onNikkeGlobalStart as any)
  document.removeEventListener('touchmove', onNikkeGlobalMove as any)
  document.removeEventListener('touchend', onNikkeGlobalEnd as any)
  document.removeEventListener('mousedown', onNikkeGlobalStart as any)
  document.removeEventListener('mousemove', onNikkeGlobalMove as any)
  document.removeEventListener('mouseup', onNikkeGlobalEnd as any)
})

onBeforeRouteLeave(() => {
  if (chatHistory.value.length > 0) {
    const confirmed = window.confirm('Are you sure you want to leave? All unsaved progress will be lost.')
    if (!confirmed) {
      return false
    }
  }
})

// Methods
const resetCharacterPlacement = () => {
  market.live2d.triggerResetPlacement()
}

const deleteLastMessage = () => {
  if (chatHistory.value.length > 0) {
    chatHistory.value.pop()
    if (chatHistory.value.length === 0) {
      counselingScene.value = null
    }
    clearGameChoiceState()
  }
}

const saveSession = () => {
  const sessionData = buildSessionExportData({
    chatHistory: chatHistory.value,
    characterProfiles: characterProfiles.value,
    characterProgression: characterProgression.value,
    storySummary: storySummary.value,
    lastSummarizedIndex: lastSummarizedIndex.value,
    summarizationSuccessCount: summarizationSuccessCount.value,
    summaryJustCompacted: summaryJustCompacted.value,
    mode: mode.value,
    rosterRows: rosterRows.value,
    playerCharacter: {
      useCustomCharacter: useCustomPlayerCharacter.value,
      characterName: resolvedPlayerCharacterKey.value || undefined
    },
    enableAnimationReplay: enableAnimationReplay.value,
    apiProvider: apiProvider.value,
    model: getModelForProvider(apiProvider.value),
    playbackMode: playbackMode.value,
    yapEnabled: market.live2d.yapEnabled,
    ttsEnabled: ttsEnabled.value,
    ttsEndpoint: ttsEndpoint.value,
    ttsProvider: ttsProvider.value,
    gptSovitsEndpoint: gptSovitsEndpoint.value,
    gptSovitsBasePath: gptSovitsBasePath.value,
    tokenUsage: tokenUsage.value,
    enableContextCaching: enableContextCaching.value,
    allowWebSearchFallback: allowWebSearchFallback.value,
    reasoningEffort: reasoningEffort.value,
    openRouterSpeed: openRouterSpeed.value,
    zaiKeyPlan: zaiKeyPlan.value,
    autoCompactSummaries: autoCompactSummaries.value,
    autoCompactFrequency: autoCompactFrequency.value,
    counselingSessionId: counselingScene.value?.sessionId
  })

  downloadSessionFile(sessionData)
}

const triggerRestore = () => {
  fileInput.value?.click()
}

const triggerFolderPicker = () => {
  folderInput.value?.click()
}

const handleFolderSelection = (event: Event) => {
  const input = event.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return

  market.live2d.clearBackgroundImages()

  backgroundFolderName.value = input.files[0].webkitRelativePath.split('/')[0]

  const loadResult = market.live2d.loadBackgroundImages(input.files)
  const feedback = formatBackgroundFolderLoadFeedback({
    folderName: backgroundFolderName.value,
    matchCount: loadResult.matchCount,
    aliasMatchCount: loadResult.aliasMatches.length,
    unmatchedImageCount: loadResult.unmatchedImageFiles.length
  })
  for (const message of feedback.info) console.log(message)
  for (const message of feedback.warnings) console.warn(message)

  input.value = ''
}

const onBackgroundImagesToggle = (enabled: boolean) => {
  if (enabled && (lowPowerMode.value || mobileOptimizations.value)) return
  market.live2d.backgroundImagesEnabled = enabled
  localStorage.setItem('nikke_background_images_enabled', String(enabled))
  if (!enabled) {
    market.live2d.clearBackgroundImages()
    backgroundFolderName.value = ''
  }
}

const handleFileUpload = (event: Event) => {
  const target = event.target as HTMLInputElement

  if (target.files && target.files.length > 0) {
    const file = target.files[0]
    const reader = new FileReader()

    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string
        const data = JSON.parse(content)

        isRestoring.value = true
        clearGameChoiceState()
        nikkeOverlayVisible.value = false
        selectedMessageIndex.value = null

        if (data.chatHistory && Array.isArray(data.chatHistory)) {
          chatHistory.value = reconstructChatHistory(data.chatHistory, getCharacterName)
          selectedMessageIndex.value = null
        }
        if (data.characterProfiles) {
          characterProfiles.value = data.characterProfiles
        }
        if (data.characterProgression) {
          characterProgression.value = data.characterProgression
        }
        if (Array.isArray(data.rosterRows)) {
          rosterRows.value = data.rosterRows
        }
        if (data.storySummary) {
          storySummary.value = data.storySummary
        }
        const restoredPlayerCharacter = validatePlayerCharacterState(data.playerCharacter)
        useCustomPlayerCharacter.value = restoredPlayerCharacter.useCustomCharacter
        selectedPlayerCharacterName.value = restoredPlayerCharacter.characterName || selectedPlayerCharacterName.value
        ensureValidSelectedPlayerCharacter()
        if (data.lastSummarizedIndex !== undefined) {
          lastSummarizedIndex.value = data.lastSummarizedIndex
        }
        if (typeof data.summarizationSuccessCount === 'number') {
          summarizationSuccessCount.value = data.summarizationSuccessCount
        }
        if (typeof data.summaryJustCompacted === 'boolean') {
          summaryJustCompacted.value = data.summaryJustCompacted
        }
        if (data.mode) {
          mode.value = data.mode
        }

        if (data.settings) {
          const sessionId = parseStoryProviderId(String(data.settings.apiProvider ?? ''))
          let choices: ModelChoice[] = []
          if (sessionId) {
            const listed = await listStoryModels(sessionId, getApiKeyForProvider(sessionId).trim() || undefined, sessionId === 'local' ? { localUrl: localUrl.value } : undefined)
            if (sessionId === 'local') {
              localModelsFetchFailed.value = !listed.ok
            }
            if (listed.ok) {
              choices = listed.choices
              modelsByProvider.value = { ...modelsByProvider.value, [sessionId]: listed.choices }
            } else {
              if (sessionId === 'local') {
                modelsByProvider.value = { ...modelsByProvider.value, local: [] }
              } else if (modelsByProvider.value[sessionId]) {
                choices = modelsByProvider.value[sessionId] ?? []
              }
              if (choices.length === 0 && typeof data.settings.model === 'string' && data.settings.model) {
                choices = [{ label: data.settings.model, value: data.settings.model }]
              }
            }
          }

          const validated = validateSessionSettings(data.settings, choices)
          const modelWarning = applyValidatedSessionSettings({
            validated,
            playbackMode,
            setYapEnabled: (value) => { market.live2d.yapEnabled = value },
            ttsEnabled,
            ttsEndpoint,
            ttsProvider,
            gptSovitsEndpoint,
            gptSovitsBasePath,
            tokenUsage,
            enableContextCaching,
            allowWebSearchFallback,
            reasoningEffort,
            openRouterSpeed,
            zaiKeyPlan,
            autoCompactSummaries,
            autoCompactFrequency,
            apiProvider,
            model: sessionId === 'local' ? localModel : model
          })
          if (modelWarning) {
            chatHistory.value.push({ role: 'system', content: modelWarning })
          }
        }

        lastSummarizedIndex.value = adjustLastSummarizedIndex(chatHistory.value.length, lastSummarizedIndex.value, tokenUsage.value)

        await nextTick()
        isRestoring.value = false

        isLoadedSession.value = true

        // Clear input value so same file can be selected again if needed
        target.value = ''

        // Close settings
        showSettings.value = false

        // Scroll to bottom
        scrollToBottom()

        const parsedCounselingScene = await parseCounselingSceneAnchor(data.counselingSessionId)
        if (parsedCounselingScene.status === 'rejected') {
          console.warn('Rejected counseling session id from save file', data.counselingSessionId)
        }
        counselingScene.value = parsedCounselingScene.status === 'ready' ? parsedCounselingScene.anchor : null

        // Add system message to confirm restore
        chatHistory.value.push({ role: 'system', content: 'Session restored successfully.' })
      } catch (error) {
        console.error('Failed to parse session file:', error)
        chatHistory.value.push({ role: 'system', content: 'Error: Failed to restore session. Invalid JSON file.' })
        isRestoring.value = false
      }
    }
    reader.readAsText(file)
  }
}

const renderMarkdown = (text: string) => {
  return marked(text)
}

const handleEnter = (e: KeyboardEvent) => {
  if (!e.shiftKey) {
    sendMessage()
  }
}

const scrollToBottom = () => {
  nextTick(() => {
    if (chatHistoryRef.value) {
      chatHistoryRef.value.scrollTop = chatHistoryRef.value.scrollHeight
    }
  })
}

const clearGameChoiceState = ({ resolvePendingWait = false }: { resolvePendingWait?: boolean } = {}) => {
  const pendingResolver = nextActionResolver

  nextActionResolver = null
  waitingForNext.value = false
  gameChoices.value = []
  pendingGameChoices.value = []
  choicesAwaitingReveal.value = false
  pendingGameChoiceText.value = null
  abortCurrentPlaybackForChoice.value = false

  if (resolvePendingWait && pendingResolver) {
    pendingResolver()
  }
}

// If a Game Mode choice was selected during playback, queue and send it once the
// current request finishes. This must be called from any function that drives
// an AI turn (sendMessage/continueStory/retryLastMessage), otherwise the choice
// can appear to do nothing.
const flushPendingGameChoice = () => {
  if (!pendingGameChoiceText.value) return

  const attemptFlush = () => {
    const next = pendingGameChoiceText.value
    if (!next) return

    if (isLoading.value) {
      setTimeout(attemptFlush, 50)
      return
    }

    abortCurrentPlaybackForChoice.value = false
    userInput.value = next
    pendingGameChoiceText.value = null

    void sendMessage()
  }

  setTimeout(attemptFlush, 0)
}

const buildAiTurnContext = (logTag: string) => ({
  isLoading,
  isGenerating,
  isStopped,
  showRetry,
  chatHistory,
  getActiveAbortController: () => activeAbortController,
  setActiveAbortController: (ctrl: AbortController | null) => { activeAbortController = ctrl },
  setRandomLoadingMessage,
  scrollToBottom,
  callAI,
  processAIResponse,
  clearRemindersAfterSuccess,
  flushPendingGameChoice,
  logTag
})

const sendMessage = async () => {
  const interruptingCounseling = counselingActive.value
  if (interruptingCounseling) abortCounselingPlayback()

  if (!userInput.value.trim()) return
  if (isLoading.value && !interruptingCounseling) return
  if (!ensureApiKeyForCurrentProvider()) return
  if (gameChoices.value.length > 0 || pendingGameChoices.value.length > 0 || choicesAwaitingReveal.value) return

  const text = sanitizeText(userInput.value)

  syncRosterFromPrompt(text)

  userInput.value = ''
  chatHistory.value.push({ role: 'user', content: text })
  scrollToBottom()
  lastPrompt.value = text

  await executeAiTurn(buildAiTurnContext('sendMessage'))
}

const retryLastMessage = async () => {
  if (!ensureApiKeyForCurrentProvider()) return

  clearGameChoiceState()

  if (chatHistory.value.length > 0 && chatHistory.value[chatHistory.value.length - 1].role === 'system') {
    chatHistory.value.pop()
  }

  scrollToBottom()

  await executeAiTurn(buildAiTurnContext('retryLastMessage'))
}

const regenerateResponse = async () => {
  if (chatHistory.value.length > 0) {
    const lastMsg = chatHistory.value[chatHistory.value.length - 1]
    // Only allow regenerating assistant messages
    if (lastMsg.role === 'assistant') {
      chatHistory.value.pop()
      await retryLastMessage()
    }
  }
}

const armCloseWithoutContinue = () => {
  ignoreContinueUntil = Date.now() + 500
}

const abortCounselingPlayback = () => {
  counselingToken += 1
  counselingActive.value = false
  counselingPhase.value = null
  if (isTyping.value) stopTypewriter()
  clearGameChoiceState({ resolvePendingWait: true })
  abortCurrentPlaybackForChoice.value = false
}

const leaveCounselingReplay = () => {
  if (!counselingActive.value && counselingPhase.value === null) {

    return
  }

  abortCounselingPlayback()
  isLoading.value = false
  waitingForNext.value = false
  nikkeOverlayVisible.value = false
  selectedMessageIndex.value = null
  armCloseWithoutContinue()
}

const stopGeneration = () => {
  abortCounselingPlayback()
  isStopped.value = true
  isLoading.value = false
  nikkeOverlayVisible.value = false
  selectedMessageIndex.value = null

  // Abort any in-flight HTTP requests
  if (activeAbortController) {
    activeAbortController.abort()
    activeAbortController = null
  }

  if (isTyping.value) {
    stopTypewriter()
  }

  // Cancel any pending choice/manual wait before the old turn can arm stale state.
  clearGameChoiceState({ resolvePendingWait: true })
}

const closeNikkeOverlay = () => {
  nikkeTapState.startedOnInteractive = true
  const scripted = counselingActive.value || counselingPhase.value !== null
  stopGeneration()
  if (scripted) armCloseWithoutContinue()
}

const nextAction = () => {
  if (counselingPhase.value === 'ended') {
    leaveCounselingReplay()

    return
  }

  if (Date.now() < ignoreContinueUntil) {
    ignoreContinueUntil = 0

    return
  }

  // Never allow advancing while game choices are pending/visible.
  if (gameChoices.value.length > 0 || choicesAwaitingReveal.value) {

    return
  }
  if (nextActionResolver) {
    nextActionResolver()
    nextActionResolver = null
    waitingForNext.value = false
  } else if (!isLoading.value) {
    // If no action is pending, request continuation
    continueStory()
  }
}

const continueStory = async () => {
  if (isLoading.value) return
  if (!ensureApiKeyForCurrentProvider()) return

  clearGameChoiceState()

  const text = mode.value === 'story' ? prompts.continue.story : prompts.continue.roleplay
  chatHistory.value.push({ role: 'user', content: text })
  scrollToBottom()
  lastPrompt.value = text

  await executeAiTurn(buildAiTurnContext('continueStory'))
}

const getUserReminders = (): string => {
  const { text, togglesToClear } = getUserRemindersFromComposable(mode.value, prompts.reminders as Record<string, string>, {
    playerCharacterName: activePlayerCharacterName.value,
    customPlayerCharacterActive: isCustomPlayerCharacterActive.value,
    debugMode: isDebugModeActive.value
  })

  const toggleMap: Record<string, Ref<boolean>> = {
    invalidJson: invalidJsonToggle,
    invalidJsonPersist: invalidJsonPersist,
    emptyActionsRetry: emptyActionsRetry,
    honorifics: honorificsToggle,
    narrationAndDialogueNotSplit: narrationAndDialogueNotSplitToggle,
    aiControllingUser: aiControllingUserToggle,
    wrongSpeechStyles: wrongSpeechStylesToggle,
    incorrectAnimations: incorrectAnimationsToggle,
    incorrectAnimationsPersist: incorrectAnimationsPersist,
    incorrectSpeakerLabeling: incorrectSpeakerLabelingToggle,
    narrationAsDialogue: narrationAsDialogueToggle,
    wrongCharacterOnScreen: wrongCharacterOnScreenToggle,
    npcUsingCommanderHonorifics: npcUsingCommanderHonorificsToggle,
    commanderPresentButSilent: commanderPresentButSilentToggle
  }

  for (const key of togglesToClear) {
    const entry = toggleMap[key]
    if (entry) entry.value = false
  }

  return text
}

const getFormattedAnimationsForContext = () => {
  return formatAnimationsForContext({
    characterProfiles: characterProfiles.value,
    rosterRows: rosterRows.value,
    characterCatalog,
    currentLive2dId: market.live2d.current_id,
    currentLive2dAnimations: market.live2d.animations,
    animationCache: animationCache.value
  })
}

/**
 * Runs the shared tumbling-window summarization logic and applies the
 * returned state mutations to the component refs. Returns the sliced
 * history to send to the provider.
 */
const runTumblingWindowSummarization = async (logTag: string): Promise<{ role: string; content: string }[]> => {
  const twResult = await handleTumblingWindowSummarization(
    {
      tokenUsage: tokenUsage.value,
      chatHistory: chatHistory.value,
      lastSummarizedIndex: lastSummarizedIndex.value,
      isLoadedSession: isLoadedSession.value,
      summarizationRetryPending: summarizationRetryPending.value,
      summarizationAttemptCount: summarizationAttemptCount.value,
      summarizationSuccessCount: summarizationSuccessCount.value,
      summaryJustCompacted: summaryJustCompacted.value,
      autoCompactSummaries: autoCompactSummaries.value,
      autoCompactFrequency: autoCompactFrequency.value,
      storySummary: storySummary.value,
      isStopped: isStopped.value,
      compactMinLength: COMPACT_MIN_LENGTH
    },
    {
      summarizeChunk,
      performCompaction,
      getOverlapMessageCount,
      setRandomLoadingMessage
    },
    logTag
  )

  // Apply ref mutations from the result
  if (twResult.lastSummarizedIndex !== undefined) lastSummarizedIndex.value = twResult.lastSummarizedIndex
  if (twResult.isLoadedSession !== undefined) isLoadedSession.value = twResult.isLoadedSession
  if (twResult.summarizationRetryPending !== undefined) summarizationRetryPending.value = twResult.summarizationRetryPending
  if (twResult.summarizationAttemptCount !== undefined) summarizationAttemptCount.value = twResult.summarizationAttemptCount
  if (twResult.summarizationSuccessCount !== undefined) summarizationSuccessCount.value = twResult.summarizationSuccessCount
  if (twResult.summaryJustCompacted !== undefined) summaryJustCompacted.value = twResult.summaryJustCompacted

  return twResult.historyToSend
}

const buildPromptAndDispatch = async (isRetry: boolean, logTag: string): Promise<string> => {
  resetModelReasoning()
  const isFirstTurn = chatHistory.value.filter((m) => m.role === 'user').length <= 1
  const promptParts = generateSystemPrompt(false)
  let retryInstruction = isRetry ? prompts.reminders.retry : ''

  if (needsJsonReminder.value) {
    retryInstruction += isDebugModeActive.value
      ? injectAnimReasonIntoJsonTemplate(prompts.reminders.json)
      : prompts.reminders.json
    needsJsonReminder.value = false
  }

  const historyToSend = await runTumblingWindowSummarization(`[${logTag}]`)
  // Read after summarization. The ref is the summary this turn just wrote. Goddess mode never sends one.
  const summaryForRequest = tokenUsage.value === 'goddess' ? '' : storySummary.value
  const systemContent = promptParts.system
  const animationContext = `Current Character: ${market.live2d.current_id}.\n\nAvailable Animations:\n${getFormattedAnimationsForContext()}`
  const turnContext = `${promptParts.turnContext}\n\n${animationContext}${retryInstruction}${getUserReminders()}`
  const dialogueHistory = historyToSend.filter((message) => message.role !== 'system')

  let messages: any[] = [
    { role: 'system', content: systemContent },
    ...dialogueHistory.map((m) => ({ role: m.role, content: m.content }))
  ]

  const firstTurnReminder = buildFirstTurnHonorificsReminder(
    isFirstTurn,
    isCustomPlayerCharacterActive.value,
    activePlayerCharacterName.value,
    Object.keys(playerCharacterAwareProfiles.value),
    getHonorific,
    prompts.reminders as Record<string, string>
  )
  messages = injectFirstTurnReminder(messages, firstTurnReminder)
  messages = attachTurnContext(messages, turnContext)
  messages = attachStorySummary(messages, summaryForRequest)
  messages = attachCounselingScene(messages, counselingScene.value)
  const systemText = messages[0].content
  logDebug(`[PromptCache] system fingerprint=${fingerprintText(systemText)} chars=${systemText.length}`)

  return await runStoryProvider(apiProvider.value, 'story', currentRun(messages, 'story'))
}

const callAI = async (isRetry: boolean = false): Promise<string> => {
  const isFirstTurn = chatHistory.value.filter((m) => m.role === 'user').length <= 1

  if (isFirstTurn && chatHistory.value.length > 0) {
    const firstPrompt = chatHistory.value[chatHistory.value.length - 1].content
    syncRosterFromPrompt(firstPrompt)
    const localNames = Object.keys(localCharacterProfiles)
    const variantNames = Object.keys(variantCharacterProfiles)
    const knownNames = [...localNames, ...variantNames]
    const foundNames = knownNames.filter((name) => isWholeWordPresent(firstPrompt, name))

    for (const entry of rosterRows.value) {
      const selection = parseSelectionValue(entry.selection)
      if (!selection) continue

      if (selection.type === 'variant') {
        const variantName = characterCatalog.idToName[selection.variantId]
        if (variantName && !foundNames.includes(variantName)) {
          foundNames.push(variantName)
        }
      } else if (selection.type === 'base') {
        const baseName = selection.baseName
        if (baseName && !foundNames.includes(baseName)) {
          foundNames.push(baseName)
        }
      }
    }

    if (foundNames.length > 0 && !isStopped.value) {
      logDebug('[callAI] Pre-loading local profiles for:', foundNames)
      await wrappedSearchForCharacters(foundNames)
    }
  }

  logDebug(`[callAI] isFirstTurn: ${isFirstTurn}, enableWebSearch: false`)

  const response = await buildPromptAndDispatch(isRetry, 'callAI')

  if (isStopped.value) return response

  const searchRequest = await checkForSearchRequest(response, lastPrompt.value)

  if (searchRequest && searchRequest.length > 0 && !isStopped.value) {
    logDebug('[callAI] Model requested search for characters:', searchRequest)
    const webSearchPerformed = await wrappedSearchForCharacters(searchRequest)
    setRandomLoadingMessage()

    if (webSearchPerformed && !isStopped.value) {
      logDebug('[callAI] Web search was performed, regenerating response...')
      return await callAIWithoutSearch(isRetry)
    } else {
      logDebug('[callAI] All characters found locally, using original response.')
    }
  }

  return response
}

const callAIWithoutSearch = async (isRetry: boolean = false): Promise<string> => {
  return await buildPromptAndDispatch(isRetry, 'callAIWithoutSearch')
}

const checkForSearchRequest = async (response: string, userPrompt: string = ''): Promise<string[] | null> => {
  return checkForSearchRequestUtil(response, userPrompt, {
    characterProfiles: playerCharacterAwareProfiles.value,
    characterCatalog,
    apiProvider: apiProvider.value,
    allowWebSearchFallback: allowWebSearchFallback.value
  })
}

const wrappedSearchForCharacters = async (characterNames: string[]) => {
  return searchForCharacters(
    characterNames,
    characterProfiles.value,
    allowWebSearchFallback.value,
    apiProvider.value,
    model.value,
    loadingStatus,
    setRandomLoadingMessage,
    (mode, msgs) => runStoryProvider(apiProvider.value, mode, currentRun(msgs, mode))
  )
}

const generateSystemPrompt = (enableWebSearch: boolean) => {
  const isBgReady = market.live2d.backgroundImagesEnabled && market.live2d.backgroundImageMap.size > 0
  return generateSystemPromptUtil({
    enableWebSearch,
    effectiveCharacterProfiles: effectiveCharacterProfiles.value,
    rosterRows: rosterRows.value,
    currentLive2dId: market.live2d.current_id,
    mode: mode.value,
    godModeEnabled: godModeEnabled.value,
    realisticModeEnabled: realisticModeEnabled.value,
    lowContextMode: lowContextMode.value,
    characterCatalog,
    currentUserPrompt: lastPrompt.value,
    chatHistory: chatHistory.value,
    playerCharacterName: activePlayerCharacterName.value,
    customPlayerCharacterActive: isCustomPlayerCharacterActive.value,
    backgroundImagesEnabled: isBgReady,
    backgroundImageMap: isBgReady ? market.live2d.backgroundImageMap : undefined,
    currentBackgroundFilename: isBgReady ? market.live2d.currentBackground : undefined,
    debugMode: isDebugModeActive.value
  })
}

const queueGameChoice = (choice: any) => {
  const choiceTextToSend = formatChoiceAsUserTurn(choice)

  pendingGameChoiceText.value = choiceTextToSend
  abortCurrentPlaybackForChoice.value = true

  pendingGameChoices.value = []
  choicesAwaitingReveal.value = false

  // Hide overlay immediately so the existing chatbox loading UI can show.
  nikkeOverlayVisible.value = false

  // Resume execution
  if (nextActionResolver) {
    nextActionResolver()
    nextActionResolver = null
    waitingForNext.value = false
  }

  // Clear choices
  gameChoices.value = []
}

const replayMessage = async (msg: any, index: number) => {
  await replayMessageUtil(msg, index, {
    enableAnimationReplay: enableAnimationReplay.value,
    selectedMessageIndex,
    chatMode: chatMode.value,
    nikkeOverlayVisible,
    market,
    ttsEnabled: ttsEnabled.value,
    isTyping,
    nikkeCurrentText,
    nikkeCurrentSpeaker,
    nikkeSpeakerColor,
    effectiveCharacterProfiles: effectiveCharacterProfiles.value,
    getCharacterName,
    startTypewriter,
    stopTypewriter,
    manageYap: (duration: number) => {
      if (yapTimeoutId) clearTimeout(yapTimeoutId)
      market.live2d.isYapping = true
      yapTimeoutId = setTimeout(() => {
        if (market.live2d.isYapping) market.live2d.isYapping = false
        yapTimeoutId = null
      }, duration)
    }
  })
}

const processAIResponse = async (responseStr: string, depth: number = 0, autoRetryAttempted: boolean = false) => {
  loadingStatus.value = 'Processing response...'
  const thinking = consumeModelReasoning()
  if (thinking && isDebugModeActive.value && reasoningEffort.value !== 'none') {
    logDebug('AI Thinking:', thinking)
  }
  logDebug('Raw AI Response:', responseStr)

  // Check for empty or too-short responses (model sometimes returns nothing)
  if (!responseStr || responseStr.trim().length < 20) {
    console.warn('Response too short or empty, triggering retry...')
    throw new Error('JSON_PARSE_ERROR')
  }

  let data: any[] = []

  try {
    data = parseAIResponse(responseStr)
  } catch (e) {
    console.warn('JSON parse failed, attempting text fallback parsing...', e)

    // If Auto mode is enabled and we haven't tried auto-retry yet, retry with the invalidJsonReminder
    if (invalidJsonAuto.value && !autoRetryAttempted && !isStopped.value) {
      console.log('[processAIResponse] Auto mode enabled, retrying with invalidJsonReminder...')

      // Temporarily enable the invalidJsonToggle to inject the reminder
      const previousToggleValue = invalidJsonToggle.value
      invalidJsonToggle.value = true

      try {
        setRandomLoadingMessage()
        const retryResponse = await callAI(true)

        // Restore the toggle to its previous state
        invalidJsonToggle.value = previousToggleValue

        // Process the retry response, marking that we've attempted auto-retry
        await processAIResponse(retryResponse, depth, true)
        return
      } catch (retryError) {
        // Restore the toggle even if retry failed
        invalidJsonToggle.value = previousToggleValue
        console.warn('[processAIResponse] Auto-retry failed, falling back to text parsing...', retryError)
        // Continue to fallback parsing below
      }
    }

    try {
      data = parseFallback(responseStr)

      if (data.length === 0) {
        throw new Error('Fallback parsing yielded no actions')
      }
      logDebug('Fallback parsing successful:', data)

      try {
        data = await enrichActionsWithAnimations(data, {
          currentCharacterId: market.live2d.current_id,
          filteredAnimations: getFilteredAnimations(market.live2d.animations),
          animationEnrichmentPrompt: prompts.animationEnrichment,
          preserveExistingAnimations: true,
          rawResponseText: responseStr,
          characterAnimations: animationCache.value,
          complete: (msgs) => runStoryProvider(apiProvider.value, 'enrich', currentRun(msgs, 'enrich'))
        })
      } catch (e) {
        console.warn('[processAIResponse] Animation enrichment (fallback) failed; using existing animations', e)
      }

      // Fallback was successful, but we should remind the model to use JSON next time
      needsJsonReminder.value = true
    } catch (fallbackError) {
      console.error('Failed to parse JSON response and Fallback failed', e, fallbackError)

      throw new Error('JSON_PARSE_ERROR')
    }
  }

  // Structural auto-retry: the JSON parsed successfully but the result is semantically
  // empty or broken (empty actions array, choices-only response in Game mode, or both empty).
  // Trigger the same auto-retry mechanism used for invalid JSON parse failures.
  if (invalidJsonAuto.value && !autoRetryAttempted && !isStopped.value) {
    const isEmpty = data.length === 0

    // Game mode: response was choices-only (no actual narrative actions)
    const isChoicesOnlyInGameMode = mode.value === 'game' && data.length > 0 &&
     data.every((a: any) => !a || typeof a !== 'object' || (typeof a.text !== 'string' && typeof a.character !== 'string'))
      && data.some((a: any) => a && typeof a === 'object' && Array.isArray(a.choices) && a.choices.length > 0)

    if (isEmpty || isChoicesOnlyInGameMode) {
      console.warn('[processAIResponse] Auto mode: structural issue detected (empty actions / choices-only), retrying with targeted reminder...')

      const previousToggleValue = invalidJsonToggle.value
      invalidJsonToggle.value = true
      // Use the targeted empty-actions reminder in Game mode instead of the generic one
      if (mode.value === 'game') {
        emptyActionsRetry.value = true
      }

      try {
        setRandomLoadingMessage()
        const retryResponse = await callAI(true)
        invalidJsonToggle.value = previousToggleValue
        emptyActionsRetry.value = false
        await processAIResponse(retryResponse, depth, true)
        return
      } catch (retryError) {
        invalidJsonToggle.value = previousToggleValue
        emptyActionsRetry.value = false
        console.warn('[processAIResponse] Auto-retry (structural) failed, escalating to outer retry loop...', retryError)
        throw new Error('JSON_PARSE_ERROR')
      }
    }
  }

  // If we got through all retry logic but still have no actions, escalate to the outer
  // retry loop. This prevents silently showing a blank result when the model returns
  // empty arrays.
  if (data.length === 0) {
    console.warn('[processAIResponse] No actions after all processing/retries, escalating to outer retry loop...')
    throw new Error('JSON_PARSE_ERROR')
  }

  logDebug('Parsed Action Sequence:', data)

  // Fallback: handle needs_search directives here (in case the earlier callAI() detection
  // missed them due to truncated/malformed JSON).
  const collectValidatedNeedsSearch = (actions: any[], userPrompt: string = ''): string[] => {
    const allGeneratedText = actions.map((a: any) => a?.text || '').join(' ')
    const requested: string[] = []

    for (const action of actions) {
      if (!action?.needs_search || !Array.isArray(action.needs_search)) continue
      for (const name of action.needs_search) {
        if (typeof name !== 'string') continue
        const trimmed = name.trim()
        if (trimmed) requested.push(trimmed)
      }
    }

    const unique = Array.from(new Set(requested))

    return unique.filter((name) => {
      const existingKey = Object.keys(playerCharacterAwareProfiles.value).find((key) => key.toLowerCase() === name.toLowerCase())
      if (existingKey || name.toLowerCase() === 'commander') return false
      const inUserPrompt = userPrompt && isWholeWordPresent(userPrompt, name)
      const inGeneratedText = allGeneratedText && isWholeWordPresent(allGeneratedText, name)
      return !!(inUserPrompt || inGeneratedText)
    })
  }

  const needsSearch = collectValidatedNeedsSearch(data, lastPrompt.value)
  if (needsSearch.length > 0 && !isStopped.value) {
    if (depth >= 2) {
      logDebug('[processAIResponse] needs_search detected but recursion limit reached:', needsSearch)
    } else {
      logDebug('[processAIResponse] Detected needs_search directive(s):', needsSearch)
      const webSearchPerformed = await wrappedSearchForCharacters(needsSearch)
      setRandomLoadingMessage()
      // Only regenerate if web search was actually performed
      if (webSearchPerformed && !isStopped.value) {
        logDebug('[processAIResponse] Web search performed, regenerating...')
        const followUp = await callAIWithoutSearch(false)
        await processAIResponse(followUp, depth + 1)
        return
      } else {
        logDebug('[processAIResponse] All characters found locally, continuing with original response.')
      }
    }
  }

  // Ensure narration/dialogue separation even when the model returns a single mixed text step.
  data = sanitizeActions(data)

  data = filterEchoedUserChoiceDialogueInGameMode(data, lastPrompt.value, mode.value === 'game')
  data = stripChoicesWhenNotGameMode(data, mode.value === 'game')

  // Truncate extremely long sequences that look like hallucinations
  if (data.length > 25 && mode.value !== 'story') {
    logDebug('[processAIResponse] Sequence too long, likely hallucination. Truncating.')
    data = data.slice(0, 25)
  } else if (data.length > 75 && mode.value === 'story') {
    logDebug('[processAIResponse] Sequence too long, likely hallucination. Truncating.')
    data = data.slice(0, 75)
  }

  // Fallback for Game Mode: If no choices were provided, add a default "Continue" choice
  // to prevent the user from getting stuck.
  if (mode.value === 'game') {
    const before = data
    data = ensureGameModeChoicesFallback(data, true)
    if (before !== data) {
      // no-op, helper mutated
    }
  }

  logDebug('Sanitized Action Sequence:', data)

  isGenerating.value = false
  loadingStatus.value = '...'

  if (chatMode.value === 'nikke') {
    nikkeOverlayVisible.value = true
  }

  for (const action of data) {
    if (isStopped.value) {
      logDebug('Execution stopped by user.')
      break
    }
    if (abortCurrentPlaybackForChoice.value) {
      logDebug('[processAIResponse] Aborting playback due to game choice selection.')
      break
    }
    await executeAction(action)
    if (abortCurrentPlaybackForChoice.value) {
      logDebug('[processAIResponse] Playback aborted after executing action (game choice selected).')
      break
    }
  }

  nikkeOverlayVisible.value = false
}

const getCharacterName = (id: string): string | null => {
  return getCharacterDisplayName(id, market.live2d.current_id, rosterRows.value, characterCatalog)
}

// Get the base character name (e.g., "Neon" from "Neon Bling Bullet")
const getBaseCharacterName = (id: string): string | null => {
  return getBaseCharacterDisplayName(id, market.live2d.current_id, rosterRows.value, characterCatalog)
}

const processMemoryBlock = (memory: Record<string, any>) => {
  logDebug('[AI Memory Update - New Characters Only]:', memory)
  const newProfiles: Record<string, any> = {}

  for (const [charName, profile] of Object.entries(memory)) {
    const existingKey = Object.keys(playerCharacterAwareProfiles.value).find((k) => k.toLowerCase() === charName.toLowerCase())
    if (existingKey) {
      logDebug(`[AI Memory] Skipping existing character '${charName}' (matched '${existingKey}') in memory block. Use characterProgression to update.`)
      continue
    }

    const localKey = Object.keys(localCharacterProfiles).find((k) => k.toLowerCase() === charName.toLowerCase())
    const variantKey = Object.keys(variantCharacterProfiles).find((k) => k.toLowerCase() === charName.toLowerCase())
    const resolvedKey = variantKey || localKey
    if (resolvedKey) {
      logDebug(`[AI Memory] Found local profile for '${charName}' (matched '${resolvedKey}'). IGNORING AI memory and loading local profile instead.`)
      const localProfile = variantKey ? (variantCharacterProfiles as any)[resolvedKey] : (localCharacterProfiles as any)[resolvedKey]
      newProfiles[charName] = {
        ...localProfile,
        id: localProfile.id || findCharacterIdByName(charName)
      }

      if (variantKey && charName.includes(':')) {
        const baseName = charName.split(':')[0].trim()
        const alreadyKnown = Object.keys(playerCharacterAwareProfiles.value).find((k) => k.toLowerCase() === baseName.toLowerCase())
        if (!alreadyKnown && !newProfiles[baseName]) {
          const baseKey = Object.keys(localCharacterProfiles).find((k) => k.toLowerCase() === baseName.toLowerCase())
          if (baseKey) {
            newProfiles[baseName] = { ...(localCharacterProfiles as any)[baseKey] }
            logDebug(`[AI Memory] Also loading base profile for variant "${charName}": ${baseName}`)
          }
        }
      }
      continue
    }

    if (typeof profile === 'object' && profile !== null) {
      const cleanedProfile = { ...(profile as any) }
      delete (cleanedProfile as any).honorific_for_commander
      delete (cleanedProfile as any).honorific_to_commander
      delete (cleanedProfile as any).honorific

      if (cleanedProfile.relationships && typeof cleanedProfile.relationships === 'object') {
        const relationships = { ...cleanedProfile.relationships }
        delete (relationships as any).Commander
        delete (relationships as any).commander
        cleanedProfile.relationships = Object.keys(relationships).length > 0 ? relationships : undefined
      }

      const char = findCharacterByName(charName)
      if (char) cleanedProfile.id = char.id

      const localColorKey = Object.keys(localCharacterProfiles).find((k) => k.toLowerCase() === charName.toLowerCase())
      const variantColorKey = Object.keys(variantCharacterProfiles).find((k) => k.toLowerCase() === charName.toLowerCase())
      const localProf = localColorKey ? (localCharacterProfiles as any)[localColorKey] : null
      const variantProf = variantColorKey ? (variantCharacterProfiles as any)[variantColorKey] : null
      const colorSource = variantProf || localProf
      if (colorSource?.color) cleanedProfile.color = colorSource.color

      newProfiles[charName] = cleanedProfile
    } else {
      newProfiles[charName] = profile
    }
  }

  if (Object.keys(newProfiles).length > 0) {
    characterProfiles.value = { ...characterProfiles.value, ...newProfiles }
    syncRosterFromProfiles(Object.keys(newProfiles), 'ai')
  }
}

const processCharacterProgressionBlock = (progression: Record<string, any>) => {
  logDebug('[AI Character Progression]:', progression)
  const updatedProgression = { ...characterProgression.value }
  let hasUpdates = false

  for (const [charName, prog] of Object.entries(progression)) {
    const targetKey = Object.keys(playerCharacterAwareProfiles.value).find((k) => k.toLowerCase() === charName.toLowerCase())
    const resolvedKey = targetKey || charName

    if (typeof prog === 'object' && prog !== null) {
      const updates = prog as any
      const current = (updatedProgression as any)[resolvedKey] && typeof (updatedProgression as any)[resolvedKey] === 'object' ? (updatedProgression as any)[resolvedKey] : {}

      if (updates.personality) {
        current.personality = updates.personality
        hasUpdates = true
      }

      if (updates.relationships && typeof updates.relationships === 'object') {
        current.relationships = { ...(current.relationships || {}), ...(updates.relationships || {}) }
        hasUpdates = true
      }

      if (updates.speech_style) {
        logDebug(`[AI Character Progression] BLOCKED attempt to change speech_style for '${resolvedKey}'`)
      }

      ;(updatedProgression as any)[resolvedKey] = current
    }
  }

  if (hasUpdates) characterProgression.value = updatedProgression
}

const resolveEffectiveCharId = (data: any): string => {
  let effectiveCharId = data.character

  if (effectiveCharId === 'current') {
    const speakerMatch = data.text ? data.text.match(/^\s*(?:\*\*)?([^*]+?)(?:\*\*)?\s*:\s*/) : null
    if (speakerMatch) {
      const speakerName = speakerMatch[1].trim()
      const charObj = findCharacterByName(speakerName)
      if (charObj && charObj.id !== market.live2d.current_id) {
        logDebug(`[Chat] Detected speaker '${speakerName}' in text. Switching from 'current' to: ${charObj.id}`)
        effectiveCharId = charObj.id
        data.character = effectiveCharId
      } else {
        effectiveCharId = market.live2d.current_id
      }
    } else {
      effectiveCharId = market.live2d.current_id
    }
  }

  return effectiveCharId
}

const applyActionBackground = (background: any) => {
  if (!background || !market.live2d.backgroundImagesEnabled || market.live2d.backgroundImageMap.size === 0) return

  const backgroundSelection = resolveAiBackgroundSelection({
    background,
    availableFilenames: market.live2d.backgroundImageMap.keys()
  })

  if (backgroundSelection.action === 'clear') {
    market.live2d.clearActiveBackground()
  } else if (backgroundSelection.action === 'apply') {
    const applied = backgroundSelection.filename ? market.live2d.applyBackground(backgroundSelection.filename) : false
    if (!applied) console.warn(`Background "${backgroundSelection.label || 'unknown'}" not found in loaded images`)
  }
}

const playActionAnimation = (data: any, effectiveCharId: string) => {
  if (!data.animation) return

  const requested = String(data.animation).trim()
  const isForbidden = requested === 'talk' || requested === 'talk_start' || requested === 'talk_end'
  const normalized = isForbidden ? 'idle' : requested
  logDebug(`[Chat] Requesting animation: ${normalized} (Requested: ${requested})`)

  const animCharId = effectiveCharId || market.live2d.current_id
  const resolvedAnim = resolveAnimationOverride(animCharId, normalized)
  if (resolvedAnim !== normalized) {
    logDebug(`[Chat] Animation override applied: ${normalized} -> ${resolvedAnim} for ${animCharId}`)
  }
  market.live2d.current_animation = resolvedAnim
}

const startYap = (data: any): number => {
  if (!data.speaking || ttsEnabled.value) return 0

  logDebug('Starting yap')
  if (yapTimeoutId) {
    clearTimeout(yapTimeoutId)
    yapTimeoutId = null
  }

  market.live2d.isYapping = true
  let yapDuration = 3000
  if (data.text) yapDuration = calculateYapDuration(data.text)
  else if (data.duration) yapDuration = data.duration

  logDebug(`Yap duration calculated: ${yapDuration}ms`)

  yapTimeoutId = setTimeout(() => {
    if (market.live2d.isYapping) {
      logDebug('Auto-stopping yap based on text length')
      market.live2d.isYapping = false
    }
    yapTimeoutId = null
  }, yapDuration)

  return yapDuration
}

const buildCharacterUpdatePromise = async (data: any, effectiveCharId: string): Promise<string> => {
  if (!data.character) return effectiveCharId

  if (data.character === 'none') {
    logDebug('[Chat] Hiding character sprite')
    market.live2d.isVisible = false
    return effectiveCharId
  }

  const resolvedRosterId = resolveCharacterIdFromInput(data.character, rosterRows.value, characterCatalog)
  if (resolvedRosterId) {
    data.character = resolvedRosterId
    effectiveCharId = resolvedRosterId
  }

  if (data.character.toLowerCase().includes('commander') || data.character === 'c000') {
    logDebug('[Chat] Hiding Commander sprite')
    market.live2d.isVisible = false
    return effectiveCharId
  }

  const charObj = findCharacterByIdOrName(data.character)
  if (!charObj) {
    console.warn(`[Chat] Character not found: ${data.character}`)
    return effectiveCharId
  }

  const charName = charObj.name
  const profileAlreadyKnown = Object.keys(playerCharacterAwareProfiles.value).find((k) => k.toLowerCase() === charName.toLowerCase())
  if (!profileAlreadyKnown) {
    const localKey = Object.keys(localCharacterProfiles).find((k) => k.toLowerCase() === charName.toLowerCase())
    const variantKey = Object.keys(variantCharacterProfiles).find((k) => k.toLowerCase() === charName.toLowerCase())
    const resolvedKey = variantKey || localKey
    if (resolvedKey) {
      const sourceProfile = variantKey
        ? (variantCharacterProfiles as Record<string, any>)[resolvedKey]
        : (localCharacterProfiles as Record<string, any>)[resolvedKey]
      characterProfiles.value = { ...characterProfiles.value, [charName]: { ...sourceProfile, id: sourceProfile.id || charObj.id } }
      logDebug(`[Chat] Auto-loaded local profile for new character: ${charName} (${charObj.id})`)

      if (variantKey && charName.includes(':')) {
        const baseName = charName.split(':')[0].trim()
        const baseAlreadyKnown = Object.keys(playerCharacterAwareProfiles.value).find((k) => k.toLowerCase() === baseName.toLowerCase())
        if (!baseAlreadyKnown) {
          const baseProfileKey = Object.keys(localCharacterProfiles).find((k) => k.toLowerCase() === baseName.toLowerCase())
          if (baseProfileKey) {
            characterProfiles.value = { ...characterProfiles.value, [baseName]: { ...(localCharacterProfiles as Record<string, any>)[baseProfileKey] } }
            logDebug(`[Chat] Also auto-loaded base profile for variant: ${baseName}`)
          }
        }
      }
      syncRosterFromProfiles([charName], 'ai')
    }
  }

  logDebug('[Chat] Setting visibility to true')
  market.live2d.isVisible = true

  if (charObj.id === market.live2d.current_id) {
    logDebug(`[Chat] Character ${charObj.name} (${charObj.id}) is already active. Skipping reload.`)
    market.live2d.isVisible = true
  } else {
    logDebug(`[Chat] Switching character to: ${data.character}`)
    const previousPlacement = captureSpineCanvasPlacement()
    const previousLoadTime = market.live2d.finishedLoading
    market.live2d.change_current_spine(charObj)

    logDebug('[Chat] Waiting for character load...')
    await new Promise<void>((r) => {
      const unwatch = watch(
        () => market.live2d.finishedLoading,
        (newVal) => {
          if (newVal > previousLoadTime) {
            logDebug('[Chat] Character loaded.')
            unwatch()
            setTimeout(r, 100)
          }
        }
      )
      setTimeout(() => { unwatch(); r() }, 10000)
    })

    await restoreSpineCanvasPlacement(previousPlacement)
  }

  return effectiveCharId
}

const resolveSpeakerName = (effectiveCharId: string, content: string): string | null => {
  if (effectiveCharId === 'commander') return 'Commander'

  if (effectiveCharId === 'none') {
    if (mode.value === 'story') {
      const speakerLabelMatch = content.match(/^\s*(?:\*\*\s*)?([^*:]+?)(?:\s*\*\*)?\s*:\s*/)
      return speakerLabelMatch ? speakerLabelMatch[1].trim() : null
    }
    return null
  }

  return getBaseCharacterName(effectiveCharId)
}

const resolveStoredBackground = (background: any): any => {
  if (!background || !market.live2d.backgroundImagesEnabled || market.live2d.backgroundImageMap.size === 0) return background

  const storedSelection = resolveAiBackgroundSelection({
    background,
    availableFilenames: market.live2d.backgroundImageMap.keys()
  })
  if (storedSelection.action === 'keep') return market.live2d.currentBackground || undefined
  if (storedSelection.action === 'clear') return 'none'
  if (storedSelection.action === 'apply' && storedSelection.filename) return storedSelection.filename
  return background
}

const handlePlaybackWait = async (data: any, calculatedYapDuration: number) => {
  if (isStopped.value) {
    return false
  }

  if (data.choices && Array.isArray(data.choices) && data.choices.length > 0) {
    logDebug('[Chat] Game Mode Choices detected:', data.choices)
    pendingGameChoices.value = data.choices
    choicesAwaitingReveal.value = true
    loadingStatus.value = 'Click to show choices...'
    waitingForNext.value = true

    await new Promise<void>((r) => { nextActionResolver = r })

    gameChoices.value = []
    pendingGameChoices.value = []
    choicesAwaitingReveal.value = false
    return true
  }

  const duration = data.duration || 3000

  if (playbackMode.value === 'manual') {
    loadingStatus.value = 'Click Next to advance...'
    logDebug('Waiting for user input (Manual Mode)')
    waitingForNext.value = true
    await new Promise<void>((r) => { nextActionResolver = r })
    if (data.speaking) {
      market.live2d.isYapping = false
      if (yapTimeoutId) { clearTimeout(yapTimeoutId); yapTimeoutId = null }
    }
  } else {
    loadingStatus.value = '...'
    let autoDuration = Math.max(duration, 2000)
    if (data.text) autoDuration = Math.max(autoDuration, data.text.length * 50 + 1500)
    if (data.speaking && calculatedYapDuration > 0) autoDuration = Math.max(autoDuration, calculatedYapDuration + 2000)

    logDebug(`Waiting for ${autoDuration}ms (Auto Mode)`)
    await new Promise<void>((resolve) => {
      setTimeout(() => {
        if (data.speaking) {
          logDebug('Stopping yap (Auto Mode transition)')
          market.live2d.isYapping = false
        }
        resolve()
      }, autoDuration)
    })
  }

  return false
}

const counselingPlaybackCancelled = (token: number | null) => token !== null && token !== counselingToken

const executeAction = async (data: any) => {
  const counselingActionToken = counselingActive.value ? counselingToken : null
  logDebug('Executing Action:', data)

  market.live2d.isYapping = false
  await new Promise((r) => setTimeout(r, 100))

  if (data.debug_info) logDebug('[AI Debug Info]:', data.debug_info)
  if (data.anim_reason) logDebug('[AI anim_reason]:', data.anim_reason)

  if (data.characterProfile || data.characterProfiles) {
    const legacyData = data.characterProfile || data.characterProfiles
    logDebug('[AI Compatibility] Remapping characterProfile/s to memory (Read-Only for existing):', legacyData)
    data.memory = data.memory ? { ...data.memory, ...legacyData } : legacyData
  }

  data = normalizeAiActionCharacterData(data, playerCharacterAwareProfiles.value)

  if (data.memory) processMemoryBlock(data.memory)
  if (data.characterProgression) processCharacterProgressionBlock(data.characterProgression)

  let effectiveCharId = resolveEffectiveCharId(data)
  applyActionBackground(data.background)

  const characterUpdatePromise = buildCharacterUpdatePromise(data, effectiveCharId).then((resolvedId) => {
    effectiveCharId = resolvedId
  })

  playActionAnimation(data, effectiveCharId)
  const calculatedYapDuration = startYap(data)

  if (data.text) {
    let content = data.text

    if (chatMode.value === 'nikke') {
      nikkeCurrentText.value = data.text
      const baseName = data.speaking ? getBaseCharacterName(effectiveCharId) || '' : ''
      nikkeCurrentSpeaker.value = baseName

      const fullName = getCharacterName(effectiveCharId) || baseName
      const profile = effectiveCharacterProfiles.value[fullName] || effectiveCharacterProfiles.value[baseName]
      const localProfile = (localCharacterProfiles as Record<string, any>)[fullName] || (localCharacterProfiles as Record<string, any>)[baseName]
      const variantProfile = (variantCharacterProfiles as Record<string, any>)[fullName] || (variantCharacterProfiles as Record<string, any>)[baseName]
      nikkeSpeakerColor.value = variantProfile?.color || localProfile?.color || profile?.color || '#ffffff'

      startTypewriter(data.text)

      await Promise.all([
        characterUpdatePromise,
        new Promise<void>((resolve) => {
          const check = setInterval(() => {
            if (!isTyping.value) { clearInterval(check); resolve() }
          }, 100)
        })
      ])
    } else {
      await characterUpdatePromise
    }

    if (counselingPlaybackCancelled(counselingActionToken)) return

    if (data.speaking) {
      const name = resolveSpeakerName(effectiveCharId, content)
      if (name) {
        if (ttsEnabled.value) playTTS(data.text, name, market)

        const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const namePattern = new RegExp(`^\\**${escapedName}\\**\\s*:`, 'i')
        const anyNamePattern = /^\*\*\s*[^*]+\s*\*\*:/

        if (!namePattern.test(content) && !anyNamePattern.test(content)) {
          content = `**${name}:** ${content}`
        }
      }
    }

    chatHistory.value.push({
      role: 'assistant',
      content,
      animation: market.live2d.current_animation,
      character: effectiveCharId,
      speaking: data.speaking,
      text: data.text,
      background: resolveStoredBackground(data.background)
    })
    scrollToBottom()
  } else if (chatMode.value === 'nikke') {
    nikkeCurrentText.value = ''
    nikkeDisplayedText.value = ''
    nikkeCurrentSpeaker.value = ''
    await characterUpdatePromise
  } else {
    await characterUpdatePromise
  }

  if (counselingPlaybackCancelled(counselingActionToken)) return

  const wasChoice = await handlePlaybackWait(data, calculatedYapDuration)
  if (wasChoice) return
}

const runCounselingSession = async (counselingSession: CounselingSession) => {
  const token = ++counselingToken
  counselingActive.value = true
  counselingPhase.value = 'playing'
  isStopped.value = false

  try {
    let lineId: string | undefined = counselingSession.openingLineId

    while (lineId) {
      if (token !== counselingToken) return

      const counselingLine = counselingLineById(counselingSession, lineId)
      if (!counselingLine) return

      if (!('choices' in counselingLine) && !counselingLine.next) {
        counselingPhase.value = 'ended'
      }

      isStopped.value = false
      isLoading.value = true
      loadingStatus.value = 'Playing counseling...'
      nikkeOverlayVisible.value = true
      await executeAction(counselingLineToAction(counselingLine))

      if (token !== counselingToken) return

      if ('choices' in counselingLine) {
        const chosen = pendingGameChoiceText.value
        pendingGameChoiceText.value = null
        abortCurrentPlaybackForChoice.value = false
        if (!chosen) return

        chatHistory.value.push({ role: 'user', content: chosen })
        lastPrompt.value = chosen
        scrollToBottom()
        lineId = choiceJumpTarget(counselingLine, chosen) ?? undefined
        continue
      }

      lineId = counselingLine.next
    }
  } finally {
    if (token === counselingToken) {
      counselingPhase.value = 'ended'
      counselingActive.value = true
      isLoading.value = false
      waitingForNext.value = false
    }
  }
}

const startCounselingSession = async (characterId: string, sessionId: string) => {
  if (isLoading.value || loadingCounselingSessionId.value !== null) return

  const menuCharacter = counselingMenuEntries.value.find((entry) => entry.id === characterId)
  if (!menuCharacter) return

  const selection = getSelectionForName(menuCharacter.name, characterCatalog)
  if (!selection) return

  if (chatHistory.value.length > 0) {
    const confirmed = window.confirm('Start this counseling session? The current story will be replaced.')
    if (!confirmed) return
  }

  loadingCounselingSessionId.value = sessionId
  counselingIndexError.value = null

  let character
  try {
    character = await loadCounselingCharacter(characterId)
  } catch (error) {
    console.error('Failed to load counseling character:', error)
    counselingIndexError.value = `Failed to load counseling session for ${menuCharacter.name}. Please try again.`
    loadingCounselingSessionId.value = null

    return
  } finally {
    loadingCounselingSessionId.value = null
  }

  const session = character.sessions.find((entry) => entry.id === sessionId)
  if (!session) {
    counselingIndexError.value = `Counseling session ${sessionId} was not found for ${menuCharacter.name}.`

    return
  }

  clearGameChoiceState()
  rotateOpenCodeGoSessionId()
  chatHistory.value = []
  counselingScene.value = counselingSceneAnchor(character, session)
  characterProfiles.value = {}
  characterProgression.value = {}
  storySummary.value = ''
  lastSummarizedIndex.value = 0
  summarizationRetryPending.value = false
  summarizationAttemptCount.value = 0
  summarizationLastError.value = null
  summarizationSuccessCount.value = 0
  summaryJustCompacted.value = false
  isLoadedSession.value = false
  lastPrompt.value = ''
  market.live2d.isVisible = false
  market.live2d.clearActiveBackground()
  selectedMessageIndex.value = null
  mode.value = 'game'
  useCustomPlayerCharacter.value = false
  realisticModeEnabled.value = false
  debugModeEnabled.value = false
  if (chatMode.value !== 'nikke') chatMode.value = 'nikke'
  rosterRows.value = [{
    key: `counseling-${session.id}`,
    selection: selection.selection,
    skinId: selection.skinId,
    source: 'user'
  }]
  ensureValidSelectedPlayerCharacter()
  showPresetsModal.value = false
  nikkeOverlayVisible.value = true

  void runCounselingSession(session)
}

const resetSession = () => {
  if (chatHistory.value.length === 0) return

  const confirmed = window.confirm('Are you sure you want to reset the story? All unsaved progress will be lost.')

  if (confirmed) {
    clearGameChoiceState()
    rotateOpenCodeGoSessionId()

    // Resetting the story should not keep the previous visual scene pinned to the
    // page background, so clear any active blob URL even if the pack stays loaded.
    chatHistory.value = []
    counselingScene.value = null
    characterProfiles.value = {}
    characterProgression.value = {}
    storySummary.value = ''
    lastSummarizedIndex.value = 0
    summarizationRetryPending.value = false
    summarizationAttemptCount.value = 0
    summarizationLastError.value = null
    summarizationSuccessCount.value = 0
    summaryJustCompacted.value = false
    isLoadedSession.value = false
    lastPrompt.value = ''
    market.live2d.isVisible = false
    market.live2d.current_id = 'c010'
    market.live2d.clearActiveBackground()
    selectedMessageIndex.value = null
    nikkeOverlayVisible.value = false
    rosterRows.value = []
    ensureValidSelectedPlayerCharacter()
  }
}

/**
 * Count how many messages to keep as overlap after summarization,
 * based on OVERLAP_TURNS full conversational turns (a turn = one user
 * message plus all following non-user messages).
 */
const getOverlapMessageCount = (summarizeUpTo: number): number => {
  let count = 0
  let turns = 0
  for (let i = summarizeUpTo - 1; i >= lastSummarizedIndex.value && turns < OVERLAP_TURNS; i--) {
    count++
    if (chatHistory.value[i].role === 'user') {
      turns++
    }
  }
  return count
}

const summarizeChunk = async (messages: { role: string; content: string }[]): Promise<boolean> => {
  if (messages.length === 0) return true

  loadingStatus.value = 'Summarizing story so far...'

  try {
    const summary = await summarizeChunkImpl(messages, {
      prompts,
      existingSummary: storySummary.value,
      complete: (msgs) => runStoryProvider(apiProvider.value, 'summarize', currentRun(msgs, 'summarize'))
    })

    if (summary) {
      if (storySummary.value) {
        storySummary.value += '\n\n' + summary
      } else {
        storySummary.value = summary
      }
      summarizationLastError.value = null

      return true
    }
    return false
  } catch (e) {
    console.error('Failed to summarize chunk:', e)
    summarizationLastError.value = e instanceof Error ? e.message : String(e)
    return false
  }
}

const performCompaction = async (): Promise<boolean> => {
  if (!storySummary.value || storySummary.value.length < COMPACT_MIN_LENGTH) return false

  loadingStatus.value = 'Compacting story summary...'

  try {
    const compacted = await compactSummaryImpl(storySummary.value, {
      prompts,
      complete: (msgs) => runStoryProvider(apiProvider.value, 'compact', currentRun(msgs, 'compact'))
    })

    if (compacted && compacted.trim().length > 0) {
      storySummary.value = compacted
      summaryJustCompacted.value = true
      return true
    }
    return false
  } catch (e) {
    console.error('Failed to compact summary:', e)
    return false
  }
}

const handleCompactSummary = async () => {
  if (isCompactSummaryDisabled.value || !ensureApiKeyForCurrentProvider()) return

  isLoading.value = true
  activeAbortController = new AbortController()

  try {
    const ok = await performCompaction()
    if (ok) {
      loadingStatus.value = 'Summary compacted successfully.'
    } else {
      loadingStatus.value = 'Failed to compact summary.'
    }
  } finally {
    isLoading.value = false
    activeAbortController = null
    setTimeout(() => {
      loadingStatus.value = ''
    }, 2000)
  }
}

const sanitizeText = (text: string): string => {
  let sanitized = text.replace(/<[^>]*>/g, '')
  const ALLOWED_CONTROLS = new Set(['\t', '\n', '\r'])
  sanitized = sanitized.split('').filter((c) => {
    const code = c.charCodeAt(0)
    return code > 0x1F || ALLOWED_CONTROLS.has(c)
  }).join('')
  sanitized = sanitized.trim()
  return sanitized
}

const openSummaryModal = () => {
  editableSummary.value = storySummary.value
  showSummaryModal.value = true
}

const cancelSummaryEdit = () => {
  showSummaryModal.value = false
  editableSummary.value = ''
}

const saveSummaryEdit = () => {
  const sanitized = sanitizeText(editableSummary.value)
  storySummary.value = sanitized
  showSummaryModal.value = false
  editableSummary.value = ''
}
</script>

<style scoped lang="less">
.chat-interface {
  position: absolute;
  top: -15px;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none; // Let clicks pass through to visualizer
  z-index: 1000;
}

.settings-btn {
  position: absolute;
  top: 150px;
  right: 20px;
  pointer-events: auto;
  z-index: 1001;

  @media (max-width: 768px) {
    top: 150px;
    right: 10px;
  }
}

.help-btn {
  position: absolute;
  top: 150px;
  right: 70px;
  pointer-events: auto;
  z-index: 1001;

  @media (max-width: 768px) {
    top: 150px;
    right: 60px;
  }
}

.reset-btn {
  position: absolute;
  top: 150px;
  right: 120px;
  pointer-events: auto;
  z-index: 1001;

  @media (max-width: 768px) {
    top: 150px;
    right: 110px;
  }
}

.chat-container {
  position: absolute;
  /* Initial values will be overridden by inline styles */
  display: flex;
  flex-direction: column;
  background: rgba(0, 0, 0, 0.85);
  border-radius: 10px;
  padding: 0; /* Removed padding to handle drag bar */
  pointer-events: auto;
  transition: opacity 0.3s;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
  overflow: hidden;
  z-index: 1000;
}

.chat-drag-handle {
  height: 32px;
  background: rgba(255, 255, 255, 0.1);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
  cursor: move;
  user-select: none;
  flex-shrink: 0;

  .drag-indicator {
    display: flex;
    align-items: center;
    gap: 6px;
    color: rgba(255, 255, 255, 0.7);

    .drag-title {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
  }
}

.resize-handle {
  position: absolute;
  width: 20px;
  height: 20px;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;

  &.se {
    bottom: 0;
    right: 0;
    cursor: nwse-resize;
    color: rgba(255, 255, 255, 0.3);
    &:hover {
      color: rgba(255, 255, 255, 0.8);
    }
  }

  &.sw {
    bottom: 0;
    left: 0;
    cursor: nesw-resize;
  }

  &.ne {
    top: 0;
    right: 0;
    cursor: nesw-resize;
    z-index: 20; /* Above drag handle */
  }

  &.nw {
    top: 0;
    left: 0;
    cursor: nwse-resize;
    z-index: 20; /* Above drag handle */
  }
}

.chat-history {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  margin-bottom: 0;

  .message {
    margin-bottom: 8px;
    padding: 8px;
    border-radius: 8px;
    position: relative;

    &.replay-enabled {
      cursor: pointer;
      transition: background-color 0.2s;

      &:hover {
        background: rgba(255, 255, 255, 0.2);
      }
    }

    &.selected {
      background: rgba(184, 134, 11, 0.6) !important;
      border: 1px solid #ffd700;
    }

    &.user {
      background: rgba(0, 123, 255, 0.5);
      align-self: flex-end;
      max-width: 85%;
    }

    &.assistant {
      background: rgba(255, 255, 255, 0.1);
      max-width: 95%;
    }

    &.system {
      color: #ff4d4f;
      font-size: 0.8em;
    }

    .message-content {
      color: white;
      word-wrap: break-word;

      :deep(img) {
        max-width: 100%;
        height: auto;
      }
    }

    .message-top-actions {
      position: absolute;
      top: -10px;
      left: 0;
      opacity: 0.5;
      transition: opacity 0.2s;

      &:hover {
        opacity: 1;
      }
    }

    .message-actions {
      position: absolute;
      bottom: -10px;
      left: 0;
      opacity: 0.5;
      transition: opacity 0.2s;

      &:hover {
        opacity: 1;
      }
    }
  }
}

.chat-input-area {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  padding: 0 10px 10px 10px;

  @media (max-width: 1024px) {
    flex-wrap: wrap;

    .n-input {
      width: 100%;
      order: 1;
    }

    .n-button {
      flex: 1;
      order: 2;
    }
  }
}

.session-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: clamp(4px, calc(var(--chat-width, 400px) * 0.015), 8px);
  row-gap: 8px;
  margin-top: 0;
  padding: 6px 8px;
  background: rgba(0, 0, 0, 0.2);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.story-character-inline {
  order: 1;
  flex: 1 1 0;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}

.session-controls > .n-popover {
  order: 0;
  margin-left: 0;
  flex-shrink: 0;
}

.guide-content {
  padding: 20px;

  h3 {
    margin-top: 16px;
    margin-bottom: 8px;
    font-size: 18px;
    font-weight: bold;
  }

  ul {
    margin: 0;
    padding-left: 20px;
    list-style-type: disc;

    li {
      margin-bottom: 8px;
    }
  }

  code {
    background: rgba(128, 128, 128, 0.2);
    padding: 2px 4px;
    border-radius: 4px;
    font-size: 14px;
  }
}

.loading-container {
  display: flex;
  align-items: center;
  gap: 10px;
}

.loading-text {
  font-style: italic;
  opacity: 0.8;
  font-size: 0.9em;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* Settings section headers */
.settings-section-header {
  margin: 16px 0 8px 0;
  font-size: 14px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  padding: 8px 12px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--accent, #1565c0);
  border-left: 4px solid var(--accent, #1565c0);
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.02), rgba(0, 0, 0, 0));
}

.story-character-roster {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.story-character-inline {
  display: flex;
  flex-direction: column;
  gap: clamp(4px, calc(var(--chat-height, 600px) * 0.012), 8px);
  min-width: min(260px, calc(var(--chat-width, 400px) * 0.7));
  flex: 1 1 min(520px, calc(var(--chat-width, 400px) * 1.3));
  padding-top: 4px;
  max-width: 100%;
}

.character-option-disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background-color: rgba(0, 0, 0, 0.3);
}

.character-option-disabled:hover {
  background-color: rgba(0, 0, 0, 0.3);
}

.story-character-inline-header {
  display: flex;
  justify-content: flex-start;
  gap: 8px;
  padding-bottom: 4px;
}

.story-character-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  container-type: inline-size;
  max-width: 100%;
  overflow-x: hidden;
}

.story-character-select {
  min-width: 0;
  width: 100%;
}

.story-character-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 6px;
  align-items: center;
  max-width: 100%;
}

.story-character-row.compact {
  grid-template-columns: 1fr;
  gap: 6px;
  max-width: 100%;
}

/* Two-column layout when chat is wide enough */
@container (min-width: 480px) {
  .story-character-row.compact {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto minmax(60px, auto);
    gap: 6px;
    max-width: 100%;
  }

  .story-character-row.compact > * {
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
  }
}

.problems-popover-content {
  display: flex;
  flex-direction: column;
  gap: clamp(4px, calc(var(--chat-height, 600px) * 0.015), 10px);
  padding: clamp(4px, calc(var(--chat-width, 400px) * 0.015), 8px);
  min-width: min(150px, calc(var(--chat-width, 400px) * 0.4));
  max-width: min(350px, calc(var(--chat-width, 400px) * 0.9));
}

.problems-popover-header {
  font-weight: 600;
  font-size: clamp(10px, calc(var(--chat-width, 400px) * 0.03), 12px);
  opacity: 0.7;
  border-bottom: 1px solid var(--n-border-color);
  padding-bottom: 4px;
  margin-bottom: 2px;
}

.problems-popover-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: clamp(4px, calc(var(--chat-width, 400px) * 0.02), 8px);
  flex-wrap: wrap;
}

@media (max-width: 768px) {
  .story-character-row {
    grid-template-columns: 1fr;
  }

  .story-character-row.compact {
    grid-template-columns: 1fr;
  }

  .story-character-select {
    min-width: 100%;
  }

  .story-character-inline {
    min-width: 100%;
    flex: 1 1 auto;
  }

  .problems-popover-content {
    min-width: min(200px, 80vw);
    max-width: 90vw;
    gap: 6px;
  }

  .problems-popover-row {
    gap: 4px;
  }
}

.accent-blue {
  --accent: #1565c0;
}
.accent-green {
  --accent: #2e7d32;
}
.accent-purple {
  --accent: #6a1b9a;
}
.accent-light-blue {
  --accent: #00eeff;
}
.accent-orange {
  --accent: #ef6c00;
}
.accent-red {
  --accent: #c62828;
}

.game-choices-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10002;
  pointer-events: auto;
}
.choices-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 600px;
  padding: 20px;

  @media (max-width: 1024px) {
    gap: 10px;
    padding: 15px;
  }
}
.choice-btn {
  background: rgba(0, 0, 0, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.2);
  padding: 20px 30px;
  cursor: pointer;
  display: flex;
  align-items: center;
  transition: all 0.2s;
  position: relative;
  overflow: hidden;

  @media (max-width: 1024px) {
    padding: 15px 20px;
  }
}
.choice-btn:hover {
  background: rgba(0, 0, 0, 0.9);
  border-color: #00eeff;
  transform: scale(1.02);
}
.choice-marker {
  width: 8px;
  height: 8px;
  background: #00eeff;
  margin-right: 16px;
  transform: rotate(45deg);
}
.choice-text {
  color: white;
  font-size: 1.2em;
  font-weight: 500;
  letter-spacing: 1px;

  @media (max-width: 1024px) {
    font-size: 1em;
  }
}
.guide-content {
  min-height: 420px;
  display: flex;
  flex-direction: column;
  color: #e0e0e0;

  h3 {
    margin-top: 0;
    color: #00eeff;
    font-size: 1.4em;
    border-bottom: 1px solid rgba(0, 238, 255, 0.2);
    padding-bottom: 8px;
    margin-bottom: 16px;
  }

  h4 {
    color: #ffeb3b;
    margin: 12px 0 8px 0;
  }

  ul {
    padding-left: 20px;
    li {
      margin-bottom: 8px;
      line-height: 1.5;
    }
  }

  code {
    background: rgba(255, 255, 255, 0.1);
    padding: 2px 6px;
    border-radius: 4px;
    font-family: monospace;
    color: #ffeb3b;
  }
}

.guide-page {
  flex: 1;
  animation: fadeIn 0.3s ease;
}

.guide-section {
  background: rgba(255, 255, 255, 0.03);
  padding: 16px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.guide-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.guide-steps {
  display: flex;
  gap: 8px;
}

.guide-step {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  transition: all 0.3s ease;
}

.guide-step.active {
  background: #00eeff;
  transform: scale(1.2);
  box-shadow: 0 0 8px rgba(0, 238, 255, 0.5);
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.presets-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 60vh;
  overflow-y: auto;
}

.counseling-character-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.counseling-character {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 8px;
  color: #e0e0e0;
  font-family: inherit;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  text-align: left;
}

.counseling-character-chevron {
  color: #aaa;
  transition: transform 0.15s ease;

  &.open {
    transform: rotate(90deg);
  }
}

.counseling-sessions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-left: 12px;
}

.preset-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.06);

  .preset-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1;

    .preset-name-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;

      .preset-name {
        font-weight: 600;
        font-size: 14px;
        color: #e0e0e0;
      }

      .preset-meta {
        font-size: 11px;
        color: #888;
        white-space: nowrap;
      }
    }

    .preset-chars {
      font-size: 11px;
      color: #999;
      line-height: 1.4;

      .preset-char-more {
        color: #777;
        font-style: italic;
      }
    }
  }

  .preset-actions {
    display: flex;
    gap: 4px;
    flex-shrink: 0;
  }
}

.presets-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.save-preset-row {
  border-top: 1px solid var(--n-border-color);
  padding-top: 6px;
  margin-top: 2px;
}

.save-first-turn-row {
  display: flex;
  align-items: center;
  gap: 6px;
  border-top: 1px solid var(--n-border-color);
  padding: 6px 8px;
  margin: 0 8px;
}

.preset-message-preview {
  font-size: 11px;
  color: #999;
  line-height: 1.4;
  word-break: break-word;
}

.first-turn-edit-modal-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

/* ── Compact Mobile Tweaks (fixed bottom overlay, non-draggable) ── */

.chat-interface.compact-mobile {
  .settings-btn,
  .help-btn,
  .reset-btn {
    position: fixed;
    top: 8px;
    right: 8px;
    z-index: 1002;
  }

  .help-btn {
    right: 52px;
  }

  .reset-btn {
    right: 96px;
  }

  .chat-container {
    position: fixed;
    top: auto;
    left: 0;
    right: 0;
    bottom: env(safe-area-inset-bottom, 0px);
    width: 100%;
    height: 55vh;
    height: 55dvh;
    max-height: 420px;
    /* Must stay above the Spine WebGL canvas but below Naive UI popovers/modals */
    z-index: 1001;
    will-change: transform;
    border-radius: 12px 12px 0 0;
  }

  .chat-drag-handle,
  .resize-handle {
    display: none;
  }

  .chat-history {
    padding: 6px 8px;

    .message {
      max-width: 92%;
      padding: 6px;
      margin-bottom: 6px;
      font-size: 13px;
    }
  }

  .chat-input-area {
    position: relative;
    padding: 6px 8px;
    gap: 6px;
    flex-direction: column;
    align-items: stretch;

    .n-input {
      width: 100%;
      flex: none;
      order: 1;
    }

    :deep(.n-input__textarea) {
      min-height: 36px;
      max-height: 90px;
    }

    .mobile-overflow-inline {
      position: absolute;
      right: 8px;
      bottom: 8px;
      z-index: 2;

      .mobile-overflow-sheet {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 10002;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        pointer-events: auto;

        .mobile-overflow-sheet-content {
          position: relative;
          background: rgba(25, 25, 25, 0.98);
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 16px 16px 0 0;
          padding: 8px 12px;
          padding-bottom: calc(8px + env(safe-area-inset-bottom));
          display: flex;
          flex-direction: column;
          gap: 2px;
          max-height: calc(100dvh - 32px);
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;

          .mobile-overflow-sheet-close {
            position: absolute;
            top: 8px;
            right: 8px;
            width: 36px;
            height: 36px;
            display: flex;
            align-items: center;
            justify-content: center;
            appearance: none;
            -webkit-tap-highlight-color: transparent;
            border: none;
            background: transparent;
            color: #ff6b6b;
            font-size: 20px;
            border-radius: 8px;
            cursor: pointer;
            transition: background 0.15s ease;

            &:focus,
            &:focus-visible {
              outline: none;
            }

            &:hover {
              background: rgba(255, 107, 107, 0.12);
            }

            &:active {
              background: rgba(255, 107, 107, 0.2);
            }
          }

          .mobile-overflow-sheet-title {
            color: rgba(255, 255, 255, 0.5);
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            padding: 8px 12px 4px;
            padding-right: 44px;
          }

          .mobile-overflow-sheet-item {
            appearance: none;
            -webkit-tap-highlight-color: transparent;
            border: none;
            background: transparent;
            color: white;
            font-size: 16px;
            text-align: left;
            padding: 14px 12px;
            border-radius: 8px;
            cursor: pointer;
            width: 100%;
            box-sizing: border-box;
            transition: background 0.15s ease;

            &:focus,
            &:focus-visible {
              outline: none;
            }

            &:hover {
              background: rgba(255, 255, 255, 0.08);
            }

            &:active {
              background: rgba(255, 255, 255, 0.12);
            }

            &:disabled {
              color: rgba(255, 255, 255, 0.3);
              cursor: not-allowed;

              &:hover,
              &:active {
                background: transparent;
              }
            }
          }
        }
      }
    }

    .mobile-btn-row {
      display: flex;
      flex-direction: row;
      gap: 4px;
      justify-content: flex-end;
      align-items: center;
      flex-shrink: 0;
      flex-wrap: wrap;
      order: 2;
      padding-right: 44px;

      .n-button {
        flex-shrink: 0;
      }
    }
  }
}
:global(.story-gen #player-container) {
  position: relative;
  z-index: 9;
  /* Belt-and-suspenders: give the container a definite viewport
     height for story-gen so the player is never 0x0 at init on
     physical iOS (where -webkit-fill-available can resolve to 0
     when ancestor chain has no definite height). The Loader also
     forces this via inline style right before SpinePlayer() for
     the critical timing window. */
  height: 100dvh;
  width: 100%;
}
</style>
