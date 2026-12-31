import './style.css';
import * as api from './services/api';
import { buildBackup, keepExistingHeaders, parseBackup, presetListFrom } from './services/backup';
import {
  MODEL_CACHE_PREFIX, builtinProviders, cachedModels, estimateCost, forgetModels, isBuiltin, lastModel,
  modelEndpointFrom, modelPrice, normalizeChatUrl, parseModelList, parseModelPrices, rememberModel, saveModels,
} from './services/models';
import { icon } from './icons';
import logoUrl from './assets/images/logo.png';
import { toolRegistry, toolExecutors } from './tools';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

document.querySelector('#app')!.innerHTML = `
<!-- Main App Container -->
<div class="w-full h-screen flex flex-col bg-[#111111] overflow-hidden text-inverse-on-surface font-body-md">
  
  <!-- TopAppBar -->
  <header class="shrink-0 h-12 flex justify-between items-center px-container-padding bg-[#1a1c1c]/90 backdrop-blur-md text-inverse-primary font-label-md border-b border-[#333333] select-none z-50">
    <div class="flex items-center gap-3">
      <span class="font-headline-md text-headline-md font-black text-inverse-primary">LLM Tester</span>
      <span class="px-1.5 py-0.5 rounded bg-[#2a2b2d] border border-[#333333] text-[#a0a5b0] font-code-md" style="font-size:10px;">v${__APP_VERSION__}</span>
    </div>
    <div class="flex items-center gap-3">
      <div id="header-provider-badge" class="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded bg-[#1e1f20] border border-[#333333] text-[#a0a5b0] text-xs font-code-md">
        ${icon('server', 14)}
        <span id="header-provider-name">-</span>
      </div>
      <div id="header-status" class="flex items-center gap-1 text-xs">
        <span class="flex" id="header-status-icon"></span>
        <span class="text-[#a0a5b0] hidden sm:inline" id="header-status-text">Ready</span>
      </div>
    </div>
  </header>

  <!-- Body (Sidebar + Content) -->
  <div class="flex-1 flex min-h-0 relative">
    
    <!-- SideNavBar -->
    <nav class="w-16 md:w-[240px] shrink-0 flex flex-col bg-[#1a1c1c]/80 backdrop-blur-xl border-r border-[#333333] z-40 transition-all duration-300">
      <div class="p-2 md:p-container-padding flex-1 overflow-y-auto flex flex-col gap-2 mt-4">
        <!-- Tester -->
        <a class="nav-link flex items-center gap-3 px-3 py-2 rounded-lg bg-[#333333] text-inverse-on-surface font-semibold transition-colors cursor-pointer active:scale-95 justify-center md:justify-start" href="#" data-view="view-tester" title="Tester">
          ${icon('flask', 20)}
          <span class="hidden md:inline">Tester</span>
        </a>
        <!-- Compare -->
        <a class="nav-link flex items-center gap-3 px-3 py-2 rounded-lg text-[#a0a5b0] hover:bg-[#333333] transition-colors cursor-pointer justify-center md:justify-start" href="#" data-view="view-compare" title="Compare Models">
          ${icon('compare', 20)}
          <span class="hidden md:inline">Compare</span>
        </a>
        <!-- Providers -->
        <a class="nav-link flex items-center gap-3 px-3 py-2 rounded-lg text-[#a0a5b0] hover:bg-[#333333] transition-colors cursor-pointer justify-center md:justify-start" href="#" data-view="view-providers" title="Providers">
          ${icon('server', 20)}
          <span class="hidden md:inline">Providers</span>
        </a>
        <!-- History -->
        <a class="nav-link flex items-center gap-3 px-3 py-2 rounded-lg text-[#a0a5b0] hover:bg-[#333333] transition-colors cursor-pointer justify-center md:justify-start" href="#" data-view="view-history" title="History">
          ${icon('history', 20)}
          <span class="hidden md:inline">History</span>
        </a>
        <!-- Logs -->
        <a class="nav-link flex items-center gap-3 px-3 py-2 rounded-lg text-[#a0a5b0] hover:bg-[#333333] transition-colors cursor-pointer justify-center md:justify-start" href="#" data-view="view-logs" title="Logs">
          ${icon('terminal', 20)}
          <span class="hidden md:inline">Logs</span>
        </a>
        <!-- Settings -->
        <a class="nav-link flex items-center gap-3 px-3 py-2 rounded-lg text-[#a0a5b0] hover:bg-[#333333] hover:text-inverse-on-surface transition-colors cursor-pointer active:scale-95 justify-center md:justify-start" href="#" data-view="view-settings" title="Settings">
          ${icon('settings', 20)}
          <span class="hidden md:inline">Settings</span>
        </a>
      </div>
      <!-- Identitas aplikasi -->
      <div class="p-4 border-t border-[#333333] flex items-center gap-3 justify-center md:justify-start">
        <img src="${logoUrl}" alt="" width="36" height="36" class="shrink-0 rounded-lg">
        <div class="flex-col hidden md:flex min-w-0">
          <span class="font-label-md text-label-md font-bold text-inverse-on-surface truncate">LLM Tester</span>
          <span class="font-body-sm text-body-sm text-[#a0a5b0] truncate">Penguji model AI</span>
        </div>
      </div>
    </nav>

    <!-- Main Canvas Area -->
    <main class="flex-1 flex flex-col min-w-0 bg-[#111111] relative overflow-hidden z-10">

      <!-- ================= VIEWS ================= -->
      
      <!-- 1. Tester View -->
      <div id="view-tester" class="view active flex-1 flex-col overflow-hidden">
        <!-- Top Selection Bar -->
        <div class="h-14 border-b border-[#333333] bg-[#111111] flex items-center px-4 gap-3 shrink-0 z-20">
          
          <!-- Provider & URL -->
          <div class="flex items-center gap-2 shrink-0">
            <span class="font-label-md text-label-md text-[#a0a5b0] uppercase tracking-wider hidden lg:inline">Provider</span>
            <select id="provider" class="border border-[#333333] rounded bg-[#1a1c1c] flex items-center h-8 pl-2.5 pr-7 cursor-pointer hover:border-[#555555] font-body-sm text-body-sm text-inverse-on-surface font-medium outline-none shrink-0">
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="google">Google (Gemini)</option>
                <option value="custom">Custom Provider</option>
            </select>
            <div id="url-group" class="hidden items-center gap-2 ml-1">
                <span class="font-label-md text-label-md text-[#a0a5b0] uppercase tracking-wider shrink-0">URL</span>
                <input type="text" id="url" placeholder="https://api.openai.com/v1/chat/completions" value="https://api.openai.com/v1/chat/completions" class="bg-[#1a1c1c] border border-[#333333] rounded h-8 px-2 font-body-sm text-inverse-on-surface w-28 sm:w-32 md:w-40 outline-none">
            </div>
          </div>
        
          <!-- Model & Fetch -->
          <div class="flex items-center gap-2 shrink-0">
            <span class="font-label-md text-label-md text-[#a0a5b0] uppercase tracking-wider shrink-0">Model</span>
            <select id="model-select" class="border border-[#333333] rounded bg-[#1a1c1c] flex items-center h-8 pl-2.5 pr-7 cursor-pointer hover:border-[#555555] font-body-sm text-body-sm text-inverse-on-surface font-medium outline-none shrink-0">
            </select>
            <button id="refreshModelsBtn" type="button" title="Perbarui daftar model dari provider" class="bg-[#333333] text-inverse-on-surface rounded h-8 w-8 flex items-center justify-center hover:bg-[#555555] shrink-0">${icon('refresh', 16)}</button>
            <div id="custom-model-group" class="hidden items-center gap-2">
                <input type="text" id="model-input" placeholder="Ketik ID model..." class="bg-[#1a1c1c] border border-[#333333] rounded h-8 px-2 font-body-sm text-inverse-on-surface w-24 sm:w-32 md:w-40 outline-none">
                <button id="fetchModelsBtn" class="bg-[#333333] text-inverse-on-surface rounded h-8 px-3 font-label-md text-label-md hover:bg-[#555555] shrink-0 inline-flex items-center gap-1.5">${icon('refresh', 14)} Fetch</button>
                <select id="fetched-models-select" style="display: none;" class="border border-[#333333] rounded bg-[#1a1c1c] flex items-center h-8 pl-2.5 pr-7 cursor-pointer hover:border-[#555555] font-body-sm text-body-sm text-inverse-on-surface font-medium outline-none w-28 sm:w-36 md:w-44 truncate">
                    <option value="" disabled selected>-- Pilih Model --</option>
                </select>
            </div>
            <span id="model-list-status" class="text-body-sm text-[#a0a5b0] truncate max-w-[220px]"></span>
          </div>

          <!-- Right Buttons (Pinned Right) -->
          <div class="ml-auto flex items-center gap-2 shrink-0 relative">
            <div class="relative group" id="preset-menu-container">
              <button id="btn-preset-menu" class="h-8 px-2 rounded border border-[#333333] text-[#a0a5b0] hover:bg-[#1a1c1c] hover:text-inverse-on-surface flex items-center justify-center gap-1 transition-colors" title="Preset Options">
                ${icon('folder', 18)}
                ${icon('chevron-down', 14)}
              </button>
              
              <!-- Popover Menu -->
              <div id="preset-popover" class="hidden absolute right-0 top-full mt-2 w-56 bg-[#1a1c1c] border border-[#333333] rounded-md shadow-xl flex-col py-1 z-50">
                
                <div class="relative" id="preset-select-wrapper">
                  <button class="w-full text-left px-4 py-2 hover:bg-[#252728] text-body-sm text-inverse-on-surface flex items-center justify-between" id="btn-select-preset-menu" type="button">
                    <div class="flex items-center gap-2">${icon('folder', 16)} Select Preset</div>
                    ${icon('chevron-right', 16, 'text-[#a0a5b0]')}
                  </button>
                  <!-- Submenu list (Flyout ke samping kiri tanpa celah agar kursor tidak lepas) -->
                  <div id="preset-list-submenu" class="hidden absolute right-full top-0 pr-1 w-52 -mr-1 z-50">
                    <div class="bg-[#1a1c1c] border border-[#333333] rounded-md shadow-xl flex flex-col py-1 max-h-60 overflow-y-auto w-full">
                       <!-- populated by JS -->
                    </div>
                  </div>
                </div>

                <div class="h-px bg-[#333333] my-1"></div>
                
                <button id="savePresetBtn" class="w-full text-left px-4 py-2 hover:bg-[#252728] text-body-sm text-inverse-on-surface flex items-center gap-2">
                  ${icon('save', 16)} Save Current as Preset
                </button>
                
                <div class="h-px bg-[#333333] my-1"></div>
                
                <button id="deletePresetBtn" class="w-full text-left px-4 py-2 hover:bg-[#3f1919] text-body-sm text-[#ff6b6b] flex items-center gap-2">
                  ${icon('trash', 16)} Delete Preset
                </button>
                
              </div>
            </div>

            <button id="btn-toggle-parameters" class="h-8 w-8 rounded bg-inverse-primary text-[#111111] hover:bg-inverse-primary/90 flex items-center justify-center transition-colors shadow-sm ml-1" title="Toggle Parameters Sidebar">
              ${icon('sliders', 18)}
            </button>
          </div>
        </div>

        <!-- Workspace Layout -->
        <div class="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
          
          <!-- Left Pane: Inputs & Response -->
          <div class="flex-1 overflow-y-auto relative">
            <div class="w-full max-w-5xl mx-auto flex flex-col p-4 md:p-container-padding gap-container-padding pb-8">
              
              <!-- System Prompt Area -->
              <div class="flex flex-col gap-2">
                <div class="flex justify-between items-center">
                  <label class="font-label-md text-label-md font-bold text-inverse-on-surface uppercase tracking-wider flex items-center gap-2">
                    ${icon('instructions', 16, 'text-inverse-primary')}
                    System Prompt
                  </label>
                  <span id="system-prompt-count" class="font-code-md text-code-md text-[#a0a5b0]"></span>
                </div>
                <div class="border border-[#333333] rounded bg-[#141515] dev-input transition-colors hover:border-[#555555] focus-within:border-inverse-primary focus-within:border-b-2">
                  <textarea id="systemPrompt" class="w-full min-h-[80px] p-3 bg-transparent border-none focus:ring-0 font-body-md text-body-md text-inverse-on-surface resize-y" placeholder="Enter system instructions...">You are a helpful assistant with expertise in physics and computer science. Be concise and precise in your explanations.</textarea>
                </div>
              </div>
              
              <!-- User Prompt Area -->
              <div class="flex flex-col gap-2">
                <div class="flex justify-between items-center">
                  <label class="font-label-md text-label-md font-bold text-inverse-on-surface uppercase tracking-wider flex items-center gap-2">
                    ${icon('chat', 16, 'text-inverse-primary')}
                    User Prompt
                  </label>
                </div>
                <div class="border border-[#333333] rounded bg-[#141515] flex flex-col dev-input transition-colors hover:border-[#555555] focus-within:border-inverse-primary focus-within:border-b-2 relative min-h-[150px]">
                  <textarea id="userMessage" class="w-full flex-1 p-3 bg-transparent border-none focus:ring-0 font-body-md text-body-md text-inverse-on-surface resize-none" placeholder="Enter user prompt...">Explain quantum computing in 3 sentences.</textarea>
                  <div class="p-3 bg-[#1e1f20] border-t border-[#333333] flex justify-end items-center rounded-b">
                    <button id="sendBtn" class="bg-primary-container text-on-primary-container px-4 py-2 rounded font-label-md text-label-md font-bold hover:bg-surface-tint transition-colors shadow-sm flex items-center gap-2 active:scale-95">
                      Send Request
                      ${icon('send', 16)}
                    </button>
                  </div>
                </div>

                <!-- Tool Calls (Collapsible) -->
                <div id="tools-collapsible" class="border border-[#333333] rounded bg-[#141515] transition-colors hover:border-[#555555]">
                  <button id="tools-toggle" type="button" class="w-full flex items-center justify-between px-3 py-2.5 text-left">
                    <span class="flex items-center gap-2 font-label-md text-label-md text-inverse-on-surface">
                      ${icon('wrench', 16, 'text-inverse-primary')}
                      Tool Calls
                      <span id="tools-badge" class="hidden px-1.5 py-0.5 rounded text-[10px] bg-inverse-primary text-[#111111] font-bold">0</span>
                    </span>
                    <span id="tools-chevron" class="flex text-[#a0a5b0] transition-transform duration-200">${icon('chevron-down', 18)}</span>
                  </button>
                  <div id="tools-content" class="hidden border-t border-[#333333]">
                      <div class="flex border-b border-[#333333]">
                          <button id="tab-tools-visual" class="flex-1 py-2 text-xs font-label-md tracking-wider uppercase text-inverse-primary border-b-2 border-inverse-primary bg-[#222] transition-colors">Visual Tool Calls</button>
                          <button id="tab-tools-json" class="flex-1 py-2 text-xs font-label-md tracking-wider uppercase text-[#a0a5b0] border-b-2 border-transparent hover:bg-[#222] transition-colors">Advanced (JSON)</button>
                      </div>

                      <div id="tools-view-visual" class="p-3 flex flex-col gap-3">
                          <div>
                              <label class="font-label-md text-[#a0a5b0] uppercase tracking-wider block mb-1">Select Tool</label>
                              <select id="tool-select" class="w-full bg-[#141515] border border-[#333333] rounded p-2 text-body-sm text-inverse-on-surface focus:border-inverse-primary outline-none">
                                  <option value="">-- Choose a tool --</option>
                              </select>
                          </div>
                          <div id="tool-form-container" class="hidden flex-col gap-3 p-3 bg-[#111111] border border-[#222] rounded-md">
                              <!-- Dynamic form inputs go here -->
                          </div>
                          <button id="btn-run-visual-tool" class="hidden bg-inverse-primary text-[#111111] px-4 py-2 rounded font-label-md text-label-md font-bold hover:bg-inverse-primary/90 transition-colors shadow-sm self-end mt-2">
                              <span class="inline-flex items-center gap-1.5">${icon('play', 16)} Run Tool</span>
                          </button>
                      </div>

                      <div id="tools-view-json" class="p-3 hidden flex-col gap-2">
                          <div class="flex justify-between items-center">
                              <label class="font-label-md text-[#a0a5b0] uppercase tracking-wider block">Tools (JSON Array)</label>
                              <button id="btn-load-tool-example" class="text-xs text-inverse-primary hover:underline bg-transparent border-none cursor-pointer"><span class="inline-flex items-center gap-1">${icon('download', 12)} Load Example</span></button>
                          </div>
                          <textarea id="toolsJSON" rows="2" class="w-full bg-[#141515] border border-[#333333] rounded p-2 text-body-sm text-inverse-on-surface focus:border-inverse-primary outline-none font-code-md" placeholder='[ { "type": "function", "function": { "name": "get_weather" } } ]'></textarea>
                      </div>
                  </div>
                </div>
              </div>
              
              <!-- Response Area -->
              <div class="flex flex-col gap-2 mt-4 flex-1">
                <div class="flex justify-between items-center flex-wrap gap-2">
                  <label class="font-label-md text-label-md font-bold text-inverse-on-surface uppercase tracking-wider flex items-center gap-2">
                    ${icon('response', 16, 'text-inverse-primary')}
                    Response
                  </label>
                  <div class="flex items-center gap-3">
                    <span id="response-status" class="flex items-center gap-1 font-label-md text-label-md"></span>
                    <div class="flex bg-[#252728] rounded border border-[#333333] p-0.5">
                      <button class="tab active px-2 py-1 rounded bg-[#333333] shadow-sm text-inverse-on-surface font-label-md text-label-md" data-target="markdown-view"><span class="flex items-center gap-1">${icon('chat', 13)} Render</span></button>
                      <button class="tab px-2 py-1 rounded text-[#a0a5b0] hover:text-inverse-on-surface font-label-md text-label-md" data-target="json-view"><span class="flex items-center gap-1">${icon('code', 13)} Raw</span></button>
                    </div>
                  </div>
                </div>
                <div class="border border-[#333333] rounded bg-[#141515] p-4 md:p-6 min-h-[300px] shadow-sm flex flex-col relative group">
                  <div class="tab-content w-full h-full flex flex-col flex-1">
                      <div id="markdown-view" class="resp-panel active markdown-body w-full font-body-md text-body-md text-inverse-on-surface leading-relaxed overflow-y-auto">
                          ${emptyState('response', 'Belum ada respons', 'Isi prompt lalu tekan Send Request.')}
                      </div>
                      <div id="json-view" class="resp-panel w-full h-full overflow-y-auto">
                          <pre><code id="json-code" class="text-xs text-[#a7f3d0] whitespace-pre-wrap break-all"></code></pre>
                      </div>
                  </div>
                </div>
              </div>
              
            </div>
          </div>
          
          <!-- Parameters Backdrop -->
          <div id="parameters-backdrop" class="fixed inset-0 bg-[#000000cc] z-[90] hidden opacity-0 transition-opacity duration-300"></div>

          <!-- Right Pane: Settings Sidebar (Off-canvas Drawer) -->
          <div id="parameters-panel" class="fixed top-0 right-0 h-full w-full sm:w-[320px] xl:w-[360px] bg-[#1e1f20] border-l border-[#333333] flex flex-col shrink-0 z-[100] transform translate-x-full transition-transform duration-300 ease-in-out shadow-2xl">
            <div class="p-4 border-b border-[#333333] flex items-center gap-3 sticky top-0 bg-[#1e1f20] z-10 shrink-0">
              <button id="btn-close-parameters" class="text-[#a0a5b0] hover:text-inverse-on-surface p-1 rounded hover:bg-[#333333] transition-colors flex items-center justify-center cursor-pointer" title="Close Parameters">
                ${icon('close', 20)}
              </button>
              <div class="flex items-center gap-2 border-l border-[#333333] pl-3">
                ${icon('sliders', 20, 'text-inverse-primary')}
                <span class="font-headline-md text-body-lg font-semibold text-inverse-on-surface">Parameters</span>
              </div>
            </div>
            <div class="p-4 flex flex-col gap-6 overflow-y-auto pb-24">
              
              <div class="flex flex-col gap-2">
                  <div class="flex justify-between items-center">
                      <label class="font-label-md text-label-md text-inverse-on-surface font-medium flex items-center gap-1.5">${icon('key', 14, 'text-inverse-primary')} Bearer Token / API Key</label>
                  </div>
                  <input id="token" class="w-full bg-[#111111] border border-[#333333] rounded p-2 font-code-md text-code-md text-inverse-on-surface focus:ring-1 focus:ring-inverse-primary focus:border-inverse-primary dev-input" type="password" placeholder="sk-..." autocomplete="new-password" />
              </div>
              
              <!-- Temperature -->
              <div class="flex flex-col gap-2">
                <div class="flex justify-between items-center">
                  <label class="font-label-md text-label-md text-inverse-on-surface font-medium">Temperature</label>
                  <span class="font-code-md text-code-md text-inverse-primary bg-[#2a3a5a] px-2 py-0.5 rounded"><span id="temp-val">0.7</span></span>
                </div>
                <input class="w-full accent-inverse-primary h-1 bg-[#333333] rounded appearance-none cursor-pointer" max="2" min="0" step="0.1" type="range" id="temp" value="0.7"/>
                <div class="flex justify-between font-body-sm text-body-sm text-[#a0a5b0]">
                  <span>Precise</span>
                  <span>Creative</span>
                </div>
              </div>
              
              <!-- Max Tokens -->
              <div class="flex flex-col gap-2">
                <div class="flex justify-between items-center">
                  <label class="font-label-md text-label-md text-inverse-on-surface font-medium">Max Tokens</label>
                </div>
                <input class="w-full bg-[#111111] border border-[#333333] rounded p-2 font-code-md text-code-md text-inverse-on-surface focus:ring-1 focus:ring-inverse-primary focus:border-inverse-primary dev-input" id="maxTokens" type="number" value="1024"/>
              </div>
              
              <!-- Top P -->
              <div class="flex flex-col gap-2">
                <div class="flex justify-between items-center">
                  <label class="font-label-md text-label-md text-inverse-on-surface font-medium">Top P</label>
                  <span class="font-code-md text-code-md text-[#a0a5b0]"><span id="topP-val">1.0</span></span>
                </div>
                <input class="w-full accent-inverse-primary h-1 bg-[#333333] rounded appearance-none cursor-pointer" max="1" min="0" step="0.1" type="range" id="topP" value="1.0"/>
              </div>
              
              <!-- Reasoning Effort -->
              <div class="flex flex-col gap-2 opacity-40" title="Coming Soon: Reasoning Effort (o1/o3 models)">
                <div class="flex justify-between items-center">
                  <label class="font-label-md text-label-md text-inverse-on-surface font-medium">Reasoning Effort</label>
                  <span class="text-[10px] text-[#a0a5b0] border border-[#444] rounded px-1">soon</span>
                </div>
                <div class="grid grid-cols-3 gap-1 bg-[#111111] border border-[#333333] rounded p-1">
                  <button class="py-1 rounded font-label-md text-label-md text-[#a0a5b0] cursor-not-allowed" disabled>Low</button>
                  <button class="py-1 rounded bg-[#333333] text-inverse-on-surface font-label-md text-label-md font-bold shadow-sm cursor-not-allowed" disabled>Medium</button>
                  <button class="py-1 rounded font-label-md text-label-md text-[#a0a5b0] cursor-not-allowed" disabled>High</button>
                </div>
              </div>
              
              <!-- Stop Sequences -->
              <div class="flex flex-col gap-2 mb-8">
                <div class="flex justify-between items-center">
                  <label class="font-label-md text-label-md text-inverse-on-surface font-medium">Stop Sequences</label>
                  <span class="text-[10px] text-[#3cc23c] border border-[#3cc23c] rounded px-1">active</span>
                </div>
                <input id="stopSequences" class="w-full bg-[#111111] border border-[#333333] rounded p-2 font-code-md text-code-md text-inverse-on-surface focus:ring-1 focus:ring-inverse-primary focus:border-inverse-primary dev-input" placeholder="e.g. \\n, END, <stop>" type="text"/>
                <span class="font-body-sm text-body-sm text-[#a0a5b0]">Comma-separated, e.g. <code>\\n,END</code></span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <!-- /view-tester -->

      <!-- 2. Compare View -->
      <div id="view-compare" class="view flex-col flex-1 overflow-hidden" style="display:none;">
        <div class="flex flex-col h-full min-h-0">
          <!-- Prompt & Control Header -->
          <div class="shrink-0 px-container-padding pt-4 pb-2 flex flex-col gap-3 border-b border-[#333333]">
            <div class="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
              <div class="flex-1 min-w-0">
                <h1 class="font-headline-md text-headline-md font-bold text-inverse-on-surface mb-2">Multi-Model Compare</h1>
                <label class="text-[#a0a5b0] font-label-md text-label-md uppercase tracking-wider" for="compare-prompt">Prompt</label>
                <div class="mt-1">
                  <textarea id="compare-prompt" class="w-full bg-[#1a1c1c] border border-[#333333] rounded-lg p-3 text-body-md font-body-md text-inverse-on-surface focus:border-inverse-primary focus:ring-1 focus:ring-inverse-primary outline-none resize-none transition-all duration-200" placeholder="Masukkan prompt yang akan dikirim ke semua model; kirim ulang untuk melanjutkan percakapan..." rows="3"></textarea>
                </div>
                <div class="mt-2 grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-2">
                  <div>
                    <label class="text-[#a0a5b0] font-label-md text-label-md uppercase tracking-wider" for="compare-system-prompt">System Prompt (opsional)</label>
                    <textarea id="compare-system-prompt" class="w-full mt-1 bg-[#1a1c1c] border border-[#333333] rounded-lg p-2.5 text-body-sm font-body-sm text-inverse-on-surface focus:border-inverse-primary focus:ring-1 focus:ring-inverse-primary outline-none resize-none transition-all duration-200" placeholder="Instruksi agar model nurut, mis: Kerjakan tugas langsung sampai selesai tanpa bertanya atau mengecek apa pun. Kembalikan hasil lengkap dalam satu balasan." rows="2"></textarea>
                  </div>
                  <div>
                    <label class="text-[#a0a5b0] font-label-md text-label-md uppercase tracking-wider" for="compare-max-tokens">Max Tokens</label>
                    <input id="compare-max-tokens" type="number" min="64" step="64" value="4096" class="w-full mt-1 h-[38px] bg-[#1a1c1c] border border-[#333333] rounded-lg px-2.5 text-body-sm font-body-sm text-inverse-on-surface focus:border-inverse-primary focus:ring-1 focus:ring-inverse-primary outline-none" title="Batas token keluaran per model; naikkan bila respons kode terpotong" />
                  </div>
                </div>
              </div>
              <div class="flex flex-col md:items-end gap-2 shrink-0">
                <button id="compare-run-all" class="bg-inverse-primary hover:opacity-90 text-[#111111] font-label-md text-label-md px-6 py-2 rounded flex items-center gap-2 transition-colors shadow-sm active:scale-95 whitespace-nowrap w-full md:w-auto justify-center">
                  ${icon('play', 18)}
                  Run All
                </button>
                <div class="flex flex-wrap gap-2">
                  <button id="compare-add-model" class="bg-transparent border border-[#333333] text-inverse-on-surface hover:bg-[#1a1c1c] px-3 py-1 rounded text-body-sm font-body-sm flex items-center gap-1 transition-colors">
                    ${icon('plus', 14)} Add Model
                  </button>
                  <button id="compare-clear" class="bg-transparent border border-[#333333] text-inverse-on-surface hover:bg-[#1a1c1c] px-3 py-1 rounded text-body-sm font-body-sm flex items-center gap-1 transition-colors">
                    ${icon('eraser', 14)} Clear
                  </button>
                </div>
              </div>
            </div>
          </div>
          <!-- Comparison Grid -->
          <div id="compare-grid" class="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-gutter p-4 overflow-y-auto custom-scrollbar">
            <!-- Dynamic model panels inserted here -->
            <div class="col-span-full flex items-center justify-center text-[#a0a5b0] italic py-16" id="compare-empty-state">
              Add models to begin comparing responses.
            </div>
          </div>
        </div>
      </div>

      <!-- 3. Providers View -->
      <div id="view-providers" class="view flex-col flex-1 overflow-y-auto" style="display:none;">
        <div class="w-full max-w-4xl mx-auto p-4 md:p-container-padding flex flex-col gap-6">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="font-headline-lg text-headline-lg text-inverse-on-surface mb-1">Providers</h2>
              <p class="text-[#a0a5b0] font-body-sm">Manage connections to external LLM services and custom endpoints.</p>
            </div>
            <button id="btn-new-provider" class="h-9 px-4 bg-inverse-primary text-[#111111] font-label-md rounded-lg flex items-center gap-1.5 hover:opacity-90 transition-opacity shrink-0">
              ${icon('plus', 18)} Add Provider
            </button>
          </div>

          <!-- Provider Cards Grid -->
          <div id="provider-list" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <!-- Provider cards inserted here -->
          </div>
        </div>
      </div>

      <!-- 4. History View -->
      <div id="view-history" class="view flex-col flex-1 overflow-y-auto" style="display:none;">
        <div class="w-full max-w-7xl mx-auto p-4 md:p-container-padding flex flex-col h-full">
          <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
              <div>
                  <h2 class="font-headline-lg text-headline-lg text-inverse-on-surface mb-2">Request History</h2>
                  <p class="text-[#a0a5b0] font-body-md text-body-md">Log of previous LLM requests and responses.</p>
              </div>
              <div class="flex gap-3">
                  <button id="btn-refresh-history" class="h-10 px-4 md:px-6 bg-transparent border border-[#333333] text-inverse-on-surface font-label-lg rounded hover:bg-[#1a1c1c] flex items-center gap-2 transition-colors">
                      ${icon('refresh', 18)} <span class="hidden sm:inline">Refresh</span>
                  </button>
                  <button id="btn-clear-history" class="h-10 px-4 md:px-6 bg-transparent border border-[#ba1a1a] text-[#ff6b6b] font-label-lg rounded hover:bg-[#ba1a1a]/10 flex items-center gap-2 transition-colors">
                      ${icon('eraser', 18)} <span class="hidden sm:inline">Clear History</span>
                  </button>
              </div>
          </div>
          
          <div class="mt-6 border border-[#333333] rounded-lg overflow-x-auto bg-[#111111]">
              <table class="w-full min-w-[600px] text-left border-collapse">
                  <thead>
                      <tr class="bg-[#1a1c1c] border-b border-[#333333]">
                          <th class="py-3 px-4 font-label-md text-label-md text-[#a0a5b0] whitespace-nowrap">Timestamp</th>
                          <th class="py-3 px-4 font-label-md text-label-md text-[#a0a5b0] whitespace-nowrap">Provider / Model</th>
                          <th class="py-3 px-4 font-label-md text-label-md text-[#a0a5b0] whitespace-nowrap">Tokens</th>
                          <th class="py-3 px-4 font-label-md text-label-md text-[#a0a5b0] whitespace-nowrap">Latency</th>
                          <th class="py-3 px-4 font-label-md text-label-md text-[#a0a5b0] whitespace-nowrap">tok/s</th>
                          <th class="py-3 px-4 font-label-md text-label-md text-[#a0a5b0] whitespace-nowrap">Status</th>
                          <th class="py-3 px-4 font-label-md text-label-md text-[#a0a5b0] whitespace-nowrap text-right">Actions</th>
                      </tr>
                  </thead>
                  <tbody id="history-table-body" class="font-code-md text-code-md">
                      <tr><td colspan="7" class="py-8 text-center text-[#a0a5b0]">Loading history...</td></tr>
                  </tbody>
              </table>
          </div>
        </div>
      </div>

      <!-- 5. Logs View -->
      <div id="view-logs" class="view flex-col flex-1 overflow-y-auto" style="display:none;">
        <div class="w-full max-w-7xl mx-auto p-4 md:p-container-padding flex flex-col h-full">
          <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
              <div>
                  <h2 class="font-headline-lg text-headline-lg text-inverse-on-surface mb-2">HTTP Logs</h2>
                  <p class="text-[#a0a5b0] font-body-md text-body-md">Raw request/response capture. API keys are masked.</p>
              </div>
              <div class="flex gap-3">
                  <button id="btn-refresh-logs" class="h-10 px-4 md:px-6 bg-transparent border border-[#333333] text-inverse-on-surface font-label-lg rounded hover:bg-[#1a1c1c] flex items-center gap-2 transition-colors">
                      ${icon('refresh', 18)} <span class="hidden sm:inline">Refresh</span>
                  </button>
                  <button id="btn-clear-logs" class="h-10 px-4 md:px-6 bg-transparent border border-[#ba1a1a] text-[#ff6b6b] font-label-lg rounded hover:bg-[#ba1a1a]/10 flex items-center gap-2 transition-colors">
                      ${icon('eraser', 18)} <span class="hidden sm:inline">Clear Logs</span>
                  </button>
              </div>
          </div>

          <div class="mt-6 flex-1 flex flex-col lg:flex-row gap-4 min-h-[400px]">
              <!-- Log list -->
              <div class="w-full lg:w-[320px] xl:w-[420px] shrink-0 flex flex-col gap-2 overflow-y-auto pr-1 h-64 lg:h-auto border border-[#333333] lg:border-none rounded lg:rounded-none p-2 lg:p-0" id="logs-list">
                  <div class="py-8 text-center text-[#a0a5b0]">Loading logs...</div>
              </div>
              <!-- Detail -->
              <div class="flex-1 border border-[#333333] rounded-lg bg-[#111111] p-4 overflow-y-auto flex flex-col h-[500px] lg:h-auto">
                  <div id="log-detail-empty" class="py-8 text-center text-[#a0a5b0] flex-1 flex items-center justify-center">${emptyState('info', 'Pilih log untuk melihat detail')}</div>
                  <div id="log-detail" class="hidden flex-col gap-4">
                      <div class="flex items-center gap-3 flex-wrap">
                          <span id="log-d-status" class="px-2 py-0.5 rounded font-code-md text-xs font-bold shrink-0"></span>
                          <span id="log-d-meta" class="font-code-md text-xs text-[#a0a5b0] break-all"></span>
                      </div>
                      <div class="flex flex-col gap-1 shrink-0">
                          <label class="text-[#a0a5b0] font-label-md uppercase tracking-wider flex items-center gap-1.5">${icon('server', 14)} Request Headers</label>
                          <pre class="bg-[#141515] border border-[#333333] rounded p-3 text-xs text-[#a7f3d0] whitespace-pre-wrap break-all font-mono" id="log-d-headers"></pre>
                      </div>
                      <div class="flex flex-col gap-1 shrink-0">
                          <label class="text-[#a0a5b0] font-label-md uppercase tracking-wider flex items-center gap-1.5">${icon('upload', 14)} Request Body</label>
                          <pre class="bg-[#141515] border border-[#333333] rounded p-3 text-xs text-inverse-on-surface whitespace-pre-wrap break-all font-mono max-h-64 overflow-y-auto" id="log-d-req"></pre>
                      </div>
                      <div class="flex flex-col gap-1 shrink-0">
                          <label class="text-[#a0a5b0] font-label-md uppercase tracking-wider flex items-center gap-1.5">${icon('download', 14)} Response Body</label>
                          <pre class="bg-[#141515] border border-[#333333] rounded p-3 text-xs text-[#ffd7a7] whitespace-pre-wrap break-all font-mono max-h-80 overflow-y-auto" id="log-d-res"></pre>
                      </div>
                  </div>
              </div>
          </div>
        </div>
      </div>

      <!-- 6. Settings View -->
      <div id="view-settings" class="view flex-col flex-1 overflow-y-auto" style="display:none;">
        <div class="w-full max-w-3xl mx-auto p-4 md:p-container-padding flex flex-col gap-8">
          <div>
            <h2 class="font-headline-lg text-headline-lg text-inverse-on-surface mb-2">Settings</h2>
            <p class="text-[#a0a5b0] font-body-md text-body-md">App preferences, data management, and defaults.</p>
          </div>

          <!-- Default Parameters -->
          <section class="bg-[#1e1f20] border border-[#333333] rounded-lg p-5 flex flex-col gap-4">
            <h3 class="font-headline-md text-headline-md text-inverse-on-surface font-semibold flex items-center gap-2">${icon('sliders', 20, 'text-inverse-primary')} Default Parameters</h3>
            <p class="text-body-sm font-body-sm text-[#a0a5b0]">Nilai default yang diterapkan saat pertama kali buka halaman Tester.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="flex flex-col gap-1">
                <label class="text-[#a0a5b0] font-label-md">Temperature</label>
                <input id="stg-temp" type="number" min="0" max="2" step="0.1" value="0.7" class="h-10 bg-[#111111] border border-[#333333] rounded px-3 text-inverse-on-surface font-code-md focus:border-inverse-primary outline-none">
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-[#a0a5b0] font-label-md">Max Tokens</label>
                <input id="stg-max-tokens" type="number" min="64" step="64" value="4096" class="h-10 bg-[#111111] border border-[#333333] rounded px-3 text-inverse-on-surface font-code-md focus:border-inverse-primary outline-none">
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-[#a0a5b0] font-label-md">Top P</label>
                <input id="stg-top-p" type="number" min="0" max="1" step="0.1" value="1.0" class="h-10 bg-[#111111] border border-[#333333] rounded px-3 text-inverse-on-surface font-code-md focus:border-inverse-primary outline-none">
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-[#a0a5b0] font-label-md">Stop Sequences</label>
                <input id="stg-stop" type="text" value="" placeholder="mis. \\n,END" class="h-10 bg-[#111111] border border-[#333333] rounded px-3 text-inverse-on-surface font-code-md focus:border-inverse-primary outline-none">
              </div>
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-[#a0a5b0] font-label-md">Default System Prompt</label>
              <textarea id="stg-system-prompt" rows="3" class="bg-[#111111] border border-[#333333] rounded px-3 py-2 text-body-sm font-body-sm text-inverse-on-surface focus:border-inverse-primary outline-none resize-none" placeholder="Instruksi default untuk semua permintaan..."></textarea>
            </div>
            <div class="flex justify-end">
              <button id="stg-save-defaults" type="button" class="h-9 px-4 bg-inverse-primary text-[#111111] font-label-md rounded hover:opacity-90 transition-opacity"><span class="inline-flex items-center gap-1.5">${icon('save', 16)} Save Defaults</span></button>
            </div>
          </section>

          <!-- Export / Import -->
          <section class="bg-[#1e1f20] border border-[#333333] rounded-lg p-5 flex flex-col gap-4">
            <h3 class="font-headline-md text-headline-md text-inverse-on-surface font-semibold flex items-center gap-2">${icon('transfer', 20, 'text-inverse-primary')} Export / Import Data</h3>
            <p class="text-body-sm font-body-sm text-[#a0a5b0]">Backup atau pindahkan data provider, preset, dan pengaturan Compare ke perangkat lain.</p>
            <div class="flex flex-wrap gap-3">
              <button id="stg-export" type="button" class="h-10 px-5 bg-[#333333] text-inverse-on-surface font-label-md rounded hover:bg-[#555555] transition-colors flex items-center gap-2">
                ${icon('download', 18)} Export Data
              </button>
              <label class="h-10 px-5 bg-transparent border border-[#333333] text-inverse-on-surface font-label-md rounded hover:bg-[#1a1c1c] transition-colors flex items-center gap-2 cursor-pointer">
                ${icon('upload', 18)} Import Data
                <input type="file" id="stg-import" accept=".json" class="hidden">
              </label>
            </div>
            <label class="flex items-start gap-2 text-body-sm text-[#a0a5b0] cursor-pointer">
              <input id="stg-export-secrets" type="checkbox" class="accent-inverse-primary w-3.5 h-3.5 mt-0.5">
              <span>Sertakan API key dan nilai custom header dalam file export. Keduanya tersimpan sebagai <strong>teks biasa</strong>; jangan bagikan file tersebut.</span>
            </label>
          </section>

          <!-- Data Management -->
          <section class="bg-[#1e1f20] border border-[#333333] rounded-lg p-5 flex flex-col gap-4">
            <h3 class="font-headline-md text-headline-md text-inverse-on-surface font-semibold flex items-center gap-2">${icon('database', 20, 'text-inverse-primary')} Data Management</h3>
            <p class="text-body-sm font-body-sm text-[#a0a5b0]">Kelola data yang tersimpan di aplikasi ini.</p>
            <div class="flex flex-col gap-3">
              <div class="flex items-center justify-between p-3 bg-[#111111] border border-[#333333] rounded">
                <div>
                  <div class="font-label-md text-inverse-on-surface">Request History</div>
                  <div class="text-body-sm text-[#a0a5b0]">Semua log permintaan LLM dan respons</div>
                </div>
                <button id="stg-clear-history" type="button" class="h-8 px-3 border border-[#ba1a1a] text-[#ff6b6b] rounded text-body-sm hover:bg-[#ba1a1a]/10 transition-colors shrink-0"><span class="inline-flex items-center gap-1.5">${icon('eraser', 14)} Clear</span></button>
              </div>
              <div class="flex items-center justify-between p-3 bg-[#111111] border border-[#333333] rounded">
                <div>
                  <div class="font-label-md text-inverse-on-surface">HTTP Logs</div>
                  <div class="text-body-sm text-[#a0a5b0]">Log request/response HTTP mentah</div>
                </div>
                <button id="stg-clear-logs" type="button" class="h-8 px-3 border border-[#ba1a1a] text-[#ff6b6b] rounded text-body-sm hover:bg-[#ba1a1a]/10 transition-colors shrink-0"><span class="inline-flex items-center gap-1.5">${icon('eraser', 14)} Clear</span></button>
              </div>
              <div class="flex items-center justify-between p-3 bg-[#111111] border border-[#ba1a1a] rounded">
                <div>
                  <div class="font-label-md text-[#ff6b6b]">Semua Data</div>
                  <div class="text-body-sm text-[#a0a5b0]">Hapus history, logs, providers, presets, dan settings</div>
                </div>
                <button id="stg-clear-all" type="button" class="h-8 px-3 border border-[#ba1a1a] text-[#ff6b6b] bg-[#ba1a1a]/10 rounded text-body-sm hover:bg-[#ba1a1a]/20 transition-colors shrink-0 font-semibold"><span class="inline-flex items-center gap-1.5">${icon('trash', 14)} Clear All</span></button>
              </div>
            </div>
          </section>

          <!-- About -->
          <section class="bg-[#1e1f20] border border-[#333333] rounded-lg p-5 flex flex-col gap-3">
            <h3 class="font-headline-md text-headline-md text-inverse-on-surface font-semibold flex items-center gap-2">${icon('info', 20, 'text-inverse-primary')} About</h3>
            <div class="flex flex-col gap-2 text-body-sm font-body-sm">
              <div class="flex justify-between"><span class="text-[#a0a5b0]">App Name</span><span class="text-inverse-on-surface font-medium">LLM Tester</span></div>
              <div class="flex justify-between"><span class="text-[#a0a5b0]">Version</span><span class="text-inverse-on-surface font-code-md">v${__APP_VERSION__}</span></div>
              <div class="flex justify-between"><span class="text-[#a0a5b0]">Framework</span><span class="text-inverse-on-surface">Wails v2</span></div>
              <div class="flex justify-between"><span class="text-[#a0a5b0]">Platform</span><span class="text-inverse-on-surface font-code-md">windows/amd64</span></div>
            </div>
          </section>

          <div class="h-8"></div>
        </div>
      </div>

      <!-- Footer / Metrics Strip -->
      <footer class="h-8 shrink-0 flex justify-between items-center px-4 bg-[#1e1f20] text-inverse-primary font-code-md border-t border-[#333333] z-50">
        <div class="flex gap-stack-gap items-center text-inverse-on-surface">
          <div class="flex items-center gap-2 sm:gap-4 text-xs font-medium text-[#a0a5b0]">
            <span class="flex items-center gap-1">${icon('tokens', 14)} <span id="metric-tokens">-</span> <span class="hidden sm:inline">tokens</span></span>
            <span class="w-px h-3 bg-[#333333]"></span>
            <span class="flex items-center gap-1">${icon('timer', 14)} <span id="metric-latency">-</span></span>
            <span class="w-px h-3 bg-[#333333]"></span>
            <span class="flex items-center gap-1">${icon('gauge', 14)} <span id="metric-tps">-</span> <span class="hidden sm:inline">tok/s</span></span>
            <span class="w-px h-3 bg-[#333333]"></span>
            <span id="metric-status" class="font-bold truncate max-w-[150px] sm:max-w-[250px]">-</span>
          </div>
        </div>
        <div class="flex gap-4 items-center text-[#a0a5b0] text-xs">
          <span class="ml-2 px-1.5 py-0.5 rounded bg-[#303336] border border-[#333333] text-[#a0a5b0] font-code-md" style="font-size: 10px;">v${__APP_VERSION__}</span>
        </div>
      </footer>

    </main>
  </div>
</div>
`;


// DOM Elements
const providerEl = document.getElementById('provider') as HTMLSelectElement;
const urlGroupEl = document.getElementById('url-group') as HTMLDivElement;
const urlEl = document.getElementById('url') as HTMLInputElement;
const tokenEl = document.getElementById('token') as HTMLInputElement;

// Model DOM
const modelSelect = document.getElementById('model-select') as HTMLSelectElement;
const customModelGroup = document.getElementById('custom-model-group') as HTMLDivElement;
const modelInput = document.getElementById('model-input') as HTMLInputElement;
const fetchModelsBtn = document.getElementById('fetchModelsBtn') as HTMLButtonElement;
const refreshModelsBtn = document.getElementById('refreshModelsBtn') as HTMLButtonElement;
const modelListStatus = document.getElementById('model-list-status') as HTMLSpanElement;
const fetchedModelsSelect = document.getElementById('fetched-models-select') as HTMLSelectElement;

const tempEl = document.getElementById('temp') as HTMLInputElement;
const topPEl = document.getElementById('topP') as HTMLInputElement;
const tempVal = document.getElementById('temp-val') as HTMLSpanElement;
const topPVal = document.getElementById('topP-val') as HTMLSpanElement;
const maxTokensEl = document.getElementById('maxTokens') as HTMLInputElement;

const systemPromptEl = document.getElementById('systemPrompt') as HTMLTextAreaElement;
const systemPromptCount = document.getElementById('system-prompt-count') as HTMLSpanElement;
function setSystemPrompt(text: string): void {
  systemPromptEl.value = text;
  updateSystemPromptCount();
}
function updateSystemPromptCount(): void {
  systemPromptCount.textContent = `${systemPromptEl.value.length.toLocaleString('id-ID')} karakter`;
}
systemPromptEl.addEventListener('input', updateSystemPromptCount);
updateSystemPromptCount();
const userMessageEl = document.getElementById('userMessage') as HTMLTextAreaElement;
const toolsJSONEl = document.getElementById('toolsJSON') as HTMLTextAreaElement;
const stopSequencesEl = document.getElementById('stopSequences') as HTMLInputElement;
const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;
const savePresetBtn = document.getElementById('savePresetBtn') as HTMLButtonElement;
const metricTokens = document.getElementById('metric-tokens') as HTMLSpanElement;
const metricLatency = document.getElementById('metric-latency') as HTMLSpanElement;
const metricTps = document.getElementById('metric-tps') as HTMLSpanElement;
const metricStatus = document.getElementById('metric-status') as HTMLSpanElement;
const headerProviderName = document.getElementById('header-provider-name') as HTMLSpanElement;
const headerStatusIcon = document.getElementById('header-status-icon') as HTMLSpanElement;
const responseStatus = document.getElementById('response-status') as HTMLSpanElement;
const headerStatusText = document.getElementById('header-status-text') as HTMLSpanElement;

// setButton menampilkan status sementara di tombol. Simpan innerHTML-nya lebih
// dulu untuk mengembalikan isi semula (beserta ikonnya).
function setButton(btn: HTMLElement, iconName: string, label: string): void {
  btn.innerHTML = `<span class="inline-flex items-center gap-1.5">${icon(iconName, 16, iconName === 'spinner' ? 'icon-spin' : '')}${escapeHtml(label)}</span>`;
}

function emptyState(iconName: string, title: string, hint = ''): string {
  return `<div class="py-10 flex flex-col items-center gap-2 text-center font-body-md text-body-md">
      <div class="w-12 h-12 rounded-full bg-[#1e1f20] border border-[#333333] flex items-center justify-center text-[#a0a5b0]">${icon(iconName, 22)}</div>
      <div class="text-inverse-on-surface font-medium">${escapeHtml(title)}</div>
      ${hint ? `<div class="text-body-sm text-[#a0a5b0]">${escapeHtml(hint)}</div>` : ''}
    </div>`;
}

function updateHeaderStatus(state: 'ready' | 'fetching' | 'error', label?: string): void {
  const colors = { ready: '#3cc23c', fetching: '#f59e0b', error: '#ff6b6b' };
  const labels = { ready: 'Ready', fetching: 'Fetching...', error: 'Error' };
  const names = { ready: 'success', fetching: 'spinner', error: 'error' };
  const mark = icon(names[state], 14, state === 'fetching' ? 'icon-spin' : '');
  const text = label || labels[state];
  headerStatusIcon.style.color = colors[state];
  headerStatusIcon.innerHTML = mark;
  headerStatusText.textContent = text;
  responseStatus.style.color = colors[state];
  responseStatus.innerHTML = mark + escapeHtml(text);
  headerStatusText.className = state === 'error' ? 'hidden sm:inline text-[#ff6b6b]' : 'hidden sm:inline text-[#a0a5b0]';
}

function updateHeaderProvider(): void {
  const val = providerEl.value;
  if (val === 'custom' || !val) {
    headerProviderName.textContent = 'Custom';
  } else if (val.startsWith('custom_')) {
    const id = val.substring(7);
    const p = currentProviders.find(x => x.id === id);
    headerProviderName.textContent = p?.name || 'Custom';
  } else {
    headerProviderName.textContent = val.charAt(0).toUpperCase() + val.slice(1);
  }
}

const markdownView = document.getElementById('markdown-view') as HTMLDivElement;
const jsonCode = document.getElementById('json-code') as HTMLElement;
const respPanels = document.querySelectorAll('.resp-panel');
const tabs = document.querySelectorAll('.tab');
const views = document.querySelectorAll('.view');
const navLinks = document.querySelectorAll('.nav-link');

// --- Fatal error surface (visible diagnostics instead of silent blank UI) ---
function showFatalBar(msg: string) {
  let bar = document.getElementById('fatal-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'fatal-bar';
    bar.style.cssText = 'position:fixed;bottom:36px;left:0;right:0;background:#ba1a1a;color:#fff;padding:8px 12px;font:12px monospace;z-index:9999;white-space:pre-wrap;max-height:120px;overflow:auto';
    document.body.appendChild(bar);
  }
  bar.textContent += '\nJS ERROR: ' + msg;
}
window.addEventListener('error', (e) => {
  const src = e.filename || '';
  // Abaikan noise internal Wails (race hydration) yang bukan milik kode aplikasi.
  if (/(^|\/)wails\/|runtime\.js|ipc\.js/.test(src)) return;
  showFatalBar(`${e.message} @ ${e.filename}:${e.lineno}:${e.colno}`);
});
window.addEventListener('unhandledrejection', (e) => {
  const r = (e as PromiseRejectionEvent).reason;
  const msg = r && r.message ? r.message : String(r);
  if (/wails|runtime|ipc/i.test(msg)) return;
  showFatalBar('Promise: ' + msg);
});

// Navigation Logic
navLinks.forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const targetId = (e.currentTarget as HTMLElement).getAttribute('data-view');
    if (!targetId) return;

    // Remove active state from all links
    navLinks.forEach(l => {
      l.classList.remove('bg-[#333333]', 'text-inverse-on-surface', 'font-semibold');
      l.classList.add('text-[#a0a5b0]');
    });

    // Add active state to clicked link
    (e.currentTarget as HTMLElement).classList.remove('text-[#a0a5b0]');
    (e.currentTarget as HTMLElement).classList.add('bg-[#333333]', 'text-inverse-on-surface', 'font-semibold');

    // Switch views
    views.forEach(v => {
      (v as HTMLElement).style.display = 'none';
      v.classList.remove('active');
    });

    const targetView = document.getElementById(targetId);
    if (targetView) {
      targetView.style.display = 'flex';
      targetView.classList.add('active');

      // Load data based on view
      if (targetId === 'view-history') loadHistory();
      if (targetId === 'view-providers') loadProviders();
      if (targetId === 'view-logs') loadLogs();
      if (targetId === 'view-settings') loadDefaultParams();
    }
  });
});

// Drawer logic for Parameters Sidebar
const paramsPanel = document.getElementById('parameters-panel');
const paramsBackdrop = document.getElementById('parameters-backdrop');
const btnToggleParams = document.getElementById('btn-toggle-parameters');
const btnCloseParams = document.getElementById('btn-close-parameters');

function toggleParameters() {
  if (!paramsPanel || !paramsBackdrop) return;
  const isClosed = paramsPanel.classList.contains('translate-x-full');

  if (isClosed) {
    // Open
    paramsBackdrop.classList.remove('hidden');
    // requestAnimationFrame to ensure the display block applies before transitioning opacity
    requestAnimationFrame(() => {
      paramsBackdrop.classList.remove('opacity-0');
      paramsPanel.classList.remove('translate-x-full');
    });
  } else {
    // Close
    paramsBackdrop.classList.add('opacity-0');
    paramsPanel.classList.add('translate-x-full');
    setTimeout(() => {
      paramsBackdrop.classList.add('hidden');
    }, 300); // Wait for transition duration (300ms)
  }
}

btnToggleParams?.addEventListener('click', toggleParameters);
btnCloseParams?.addEventListener('click', toggleParameters);
paramsBackdrop?.addEventListener('click', toggleParameters);

// --- View Loaders ---
let currentProviders: any[] = [];

async function loadProviders() {
  try {
    const data = await api.getProviders();
    const selected = providerEl.value;
    const recordOf = () => JSON.stringify(currentProviders.find(p => 'custom_' + p.id === selected) ?? null);
    const before = recordOf();
    currentProviders = Array.isArray(data) ? data : [];
    renderProviderList();

    // Populate the Tester dropdown too
    const select = document.getElementById('provider') as HTMLSelectElement;
    // Keep the defaults, remove custom ones, then add back
    Array.from(select.options).forEach(opt => {
      if (opt.value.startsWith('custom_')) select.remove(opt.index);
    });

    currentProviders.forEach(p => {
      const opt = new Option(p.name, 'custom_' + p.id);
      select.add(opt);
    });

    // Membangun ulang opsi membuat browser melompat ke opsi pertama. Pulihkan
    // pilihan, dan sinkronkan URL/key/model hanya bila provider-nya berubah.
    const stillThere = Array.from(select.options).some(o => o.value === selected);
    if (stillThere) select.value = selected;
    if (!stillThere || before !== recordOf()) select.dispatchEvent(new Event('change'));

    // Refresh dropdown provider pada panel Compare TANPA membangun ulang
    // grid, agar stream yang sedang berjalan tidak rusak ketika pengguna
    // berpindah halaman (dulu: compareRenderGrid() menghapus panel live).
    refreshCompareProviderOptions();

  } catch (e) {
    console.error("Failed to load providers", e);
  }
}

function renderProviderList() {
  const list = document.getElementById('provider-list')!;
  if (currentProviders.length === 0) {
    list.innerHTML = `<div class="col-span-full">${emptyState('server', 'Belum ada provider', 'Klik "Add Provider" untuk menambahkan endpoint sendiri.')}</div>`;
    return;
  }
  list.innerHTML = currentProviders.map(p => {
    const modelCount = parseModelEntries(p.models || '[]').length;
    const formatBadge = (p.format || 'openai').toUpperCase();
    return `
      <div class="prov-card p-3 rounded-lg border bg-[#111111] border-[#333333] hover:border-[#555555] hover:bg-[#151617] cursor-pointer transition-all duration-150" data-prov-id="${escapeHtml(p.id)}">
        <div class="flex items-center justify-between mb-1.5">
          <span class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 shrink-0 rounded-md bg-[#2a3a5a] text-inverse-primary flex items-center justify-center font-label-md font-bold">${escapeHtml((Array.from(String(p.name ?? '').trim())[0] || '?').toUpperCase())}</span>
            <span class="font-label-md text-inverse-on-surface font-semibold truncate">${escapeHtml(p.name)}</span>
          </span>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-[#333333] text-[#a0a5b0] font-code-md shrink-0">${escapeHtml(formatBadge)}</span>
        </div>
        <div class="text-xs text-[#a0a5b0] truncate mb-1.5">${escapeHtml(p.api_url || '')}</div>
        <div class="flex items-center gap-3 text-[11px] text-[#a0a5b0]">
          <span class="flex items-center gap-1">${icon('cube', 13)} ${modelCount} model${modelCount !== 1 ? 's' : ''}</span>
          <span class="flex items-center gap-1">${icon('key', 13)} ${p.api_key ? 'API key tersimpan' : 'Tanpa API key'}</span>
        </div>
      </div>`;
  }).join('');

  list.querySelectorAll<HTMLElement>('.prov-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.dataset.provId!;
      const p = currentProviders.find((x: any) => String(x.id) === id);
      if (!p) return;
      openProviderModal(p);
    });
  });
}

// openProviderModal membuka form provider sebagai modal overlay.
// Mengisi field bila p diberikan (edit), atau kosong (new).
function openProviderModal(p?: { id: string, name: string, api_url: string, api_key: string, format: string, models: string, headers: string }): void {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;';
  const isNew = !p;
  const provId = p?.id || 'prov_' + Date.now();
  const curModels = parseModelEntries(p?.models || '[]');
  const curHeaders: Array<{ key: string, value: string }> = (() => { try { return JSON.parse(p?.headers || '[]') || []; } catch { return []; } })();

  overlay.innerHTML = `
    <div class="w-[680px] max-w-[94vw] max-h-[88vh] flex flex-col bg-[#1a1c1c] border border-[#333333] rounded-xl shadow-2xl">
      <div class="px-5 py-4 border-b border-[#333333] flex items-center justify-between shrink-0">
        <span class="font-headline-md text-inverse-on-surface font-semibold">${isNew ? 'Add Provider' : 'Edit Provider'}</span>
        <div class="flex items-center gap-2">
          <button id="pm-save" type="button" class="h-9 px-5 bg-inverse-primary text-[#111111] font-label-md rounded hover:opacity-90 transition-opacity"><span class="inline-flex items-center gap-1.5">${icon('save', 16)} Save</span></button>
          ${!isNew ? `<button id="pm-delete" type="button" class="h-9 px-5 border border-[#ba1a1a] text-[#ff6b6b] font-label-md rounded hover:bg-[#ba1a1a]/10 transition-colors"><span class="inline-flex items-center gap-1.5">${icon('trash', 16)} Delete</span></button>` : ''}
          <button id="pm-close" type="button" class="h-9 w-9 flex items-center justify-center rounded hover:bg-[#333333] text-[#a0a5b0] hover:text-inverse-on-surface transition-colors">${icon('close', 20)}</button>
        </div>
      </div>
      <div class="flex-1 overflow-y-auto custom-scrollbar p-5 flex flex-col gap-4">
        <input type="hidden" id="pm-id" value="${escapeHtml(provId)}">

        <div class="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-3">
          <div class="flex flex-col gap-1">
            <label class="text-[#a0a5b0] font-label-md text-xs uppercase tracking-wider">Name</label>
            <input type="text" id="pm-name" class="h-10 bg-[#111111] border border-[#333333] rounded px-3 text-inverse-on-surface w-full" placeholder="e.g. My OpenAI Proxy" value="${escapeHtml(p?.name || '')}">
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-[#a0a5b0] font-label-md text-xs uppercase tracking-wider">Format</label>
            <select id="pm-format" class="h-10 bg-[#111111] border border-[#333333] rounded px-3 text-inverse-on-surface w-full">
              <option value="openai"${(p?.format || 'openai') === 'openai' ? ' selected' : ''}>OpenAI</option>
              <option value="anthropic"${p?.format === 'anthropic' ? ' selected' : ''}>Anthropic</option>
              <option value="google"${p?.format === 'google' ? ' selected' : ''}>Google Gemini</option>
            </select>
          </div>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[#a0a5b0] font-label-md text-xs uppercase tracking-wider">API Base URL</label>
          <input type="text" id="pm-url" class="h-10 bg-[#111111] border border-[#333333] rounded px-3 text-inverse-on-surface w-full" placeholder="https://api.openai.com/v1/chat/completions" value="${escapeHtml(p?.api_url || '')}">
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <label class="text-[#a0a5b0] font-label-md text-xs uppercase tracking-wider">API Key <span class="text-[#a0a5b0] lowercase">(optional)</span></label>
            <input type="password" id="pm-key" class="h-10 bg-[#111111] border border-[#333333] rounded px-3 text-inverse-on-surface w-full" placeholder="sk-..." value="${escapeHtml(p?.api_key || '')}">
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-[#a0a5b0] font-label-md text-xs uppercase tracking-wider">Custom Headers</label>
            <div id="pm-headers-list" class="flex flex-col gap-2"></div>
            <button id="pm-add-header" type="button" class="self-start text-body-sm text-inverse-primary hover:underline mt-1"><span class="inline-flex items-center gap-1.5">${icon('plus', 13)} Add header</span></button>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <label class="text-[#a0a5b0] font-label-md text-xs uppercase tracking-wider">Models</label>
            <div class="flex gap-3">
              <button id="pm-toggle-reasoning" type="button" class="text-xs text-[#a0a5b0] hover:text-inverse-primary transition-colors">Toggle reasoning for all</button>
              <button id="pm-toggle-image" type="button" class="text-xs text-[#a0a5b0] hover:text-inverse-primary transition-colors">Toggle image for all</button>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button id="pm-add-model" type="button" class="h-8 px-3 bg-[#333333] text-inverse-on-surface rounded text-body-sm hover:bg-[#555555] transition-colors shrink-0"><span class="inline-flex items-center gap-1.5">${icon('refresh', 14)} Ambil dari provider</span></button>
            <input id="pm-manual-model" type="text" placeholder="ketik ID model..." class="h-8 flex-1 min-w-0 max-w-[220px] bg-[#141515] border border-[#333333] rounded px-2 text-body-sm text-inverse-on-surface focus:border-inverse-primary outline-none">
            <button id="pm-add-manual" type="button" class="h-8 px-3 border border-[#333333] text-inverse-on-surface rounded text-body-sm hover:bg-[#1a1c1c] transition-colors shrink-0"><span class="inline-flex items-center gap-1.5">${icon('plus', 14)} Add</span></button>
          </div>
          <input type="hidden" id="pm-models" value="${escapeHtml(JSON.stringify(curModels))}">
          <div id="pm-models-list" class="flex flex-col gap-2 max-h-64 overflow-y-auto custom-scrollbar pr-1"></div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  // --- Helper refs (scoped to this modal instance) ---
  const gId = (id: string) => overlay.querySelector(`#${id}`) as HTMLInputElement;
  const pmModelsList = () => overlay.querySelector('#pm-models-list') as HTMLElement;
  const pmHeadersList = () => overlay.querySelector('#pm-headers-list') as HTMLElement;

  function pmRenderCards(): void {
    const entries = parseModelEntries(gId('pm-models').value);
    const list = pmModelsList();
    if (!list) return;
    list.innerHTML = entries.length === 0
      ? '<div class="text-body-sm text-[#a0a5b0] py-1">Belum ada model.</div>'
      : entries.map((m, i) => `
        <div class="border border-[#333333] rounded bg-[#141515] p-2 flex flex-col gap-2" data-mi="${i}">
          <div class="flex gap-2 items-end">
            <div class="flex flex-col gap-0.5 min-w-0" style="flex:3;"><span class="text-xs text-[#a0a5b0]">ID</span><input type="text" data-mf="id" class="h-8 bg-[#111111] border border-[#333333] rounded px-2 text-code-md text-inverse-on-surface outline-none focus:border-inverse-primary w-full min-w-0" value="${escapeHtml(m.id)}"></div>
            <div class="flex flex-col gap-0.5 min-w-0" style="flex:2;"><span class="text-xs text-[#a0a5b0]">Name</span><input type="text" data-mf="name" class="h-8 bg-[#111111] border border-[#333333] rounded px-2 text-code-md text-inverse-on-surface outline-none focus:border-inverse-primary w-full min-w-0" value="${escapeHtml(m.name)}"></div>
            <button type="button" data-mdel class="shrink-0 text-[#ff6b6b] hover:text-[#ffa8a8] p-1 transition-colors" title="Hapus">${icon('trash', 18)}</button>
          </div>
          <div class="flex gap-4 items-center">
            <label class="flex items-center gap-1.5 text-body-sm text-inverse-on-surface cursor-pointer"><input type="checkbox" data-mf="reasoning" ${m.reasoning ? 'checked' : ''} class="accent-inverse-primary w-3.5 h-3.5"> Reasoning</label>
            <label class="flex items-center gap-1.5 text-body-sm text-inverse-on-surface cursor-pointer"><input type="checkbox" data-mf="image" ${m.image ? 'checked' : ''} class="accent-inverse-primary w-3.5 h-3.5"> Image</label>
          </div>
        </div>`).join('');
    list.querySelectorAll<HTMLElement>('[data-mi]').forEach(card => {
      const idx = parseInt(card.dataset.mi || '-1', 10);
      const commit = () => {
        const cur = parseModelEntries(gId('pm-models').value);
        if (idx < 0 || idx >= cur.length) return;
        cur[idx].id = (card.querySelector<HTMLInputElement>('[data-mf="id"]'))?.value.trim() || cur[idx].id;
        cur[idx].name = (card.querySelector<HTMLInputElement>('[data-mf="name"]'))?.value.trim() || cur[idx].id;
        cur[idx].reasoning = !!(card.querySelector<HTMLInputElement>('[data-mf="reasoning"]'))?.checked;
        cur[idx].image = !!(card.querySelector<HTMLInputElement>('[data-mf="image"]'))?.checked;
        gId('pm-models').value = JSON.stringify(cur);
      };
      card.querySelectorAll('input[data-mf]').forEach(el => el.addEventListener('change', commit));
      card.querySelector('[data-mdel]')?.addEventListener('click', () => {
        const cur = parseModelEntries(gId('pm-models').value);
        cur.splice(idx, 1);
        gId('pm-models').value = JSON.stringify(cur);
        pmRenderCards();
      });
    });
  }

  function pmAddHeader(key = '', value = ''): void {
    const c = pmHeadersList();
    if (!c) return;
    const row = document.createElement('div');
    row.className = 'flex gap-2 items-center';
    row.innerHTML = `
      <input type="text" data-hkey placeholder="Header (mis. X-Custom)" class="h-8 flex-1 min-w-0 bg-[#111111] border border-[#333333] rounded px-2 text-body-sm text-inverse-on-surface focus:border-inverse-primary outline-none" value="${escapeHtml(key)}">
      <input type="text" data-hval placeholder="Nilai" class="h-8 flex-1 min-w-0 bg-[#111111] border border-[#333333] rounded px-2 text-body-sm text-inverse-on-surface focus:border-inverse-primary outline-none" value="${escapeHtml(value)}">
      <button type="button" class="shrink-0 text-[#ff6b6b] hover:text-[#ffa8a8] p-1 transition-colors" title="Hapus">${icon('close', 16)}</button>`;
    row.querySelector('button')?.addEventListener('click', () => row.remove());
    c.appendChild(row);
  }

  function pmCollectHeaders(): string {
    const c = pmHeadersList();
    if (!c) return '';
    const pairs: Array<{ key: string, value: string }> = [];
    c.querySelectorAll<HTMLInputElement>('[data-hkey]').forEach(kEl => {
      const key = kEl.value.trim();
      if (!key) return;
      const val = (kEl.parentElement?.querySelector<HTMLInputElement>('[data-hval]'))?.value.trim() || '';
      pairs.push({ key, value: val });
    });
    return pairs.length > 0 ? JSON.stringify(pairs) : '';
  }

  // Init existing headers
  curHeaders.forEach(h => pmAddHeader(h.key, h.value));
  if (curHeaders.length === 0) pmAddHeader();
  pmRenderCards();

  // --- Wire events ---
  const closeModal = () => { overlay.remove(); };

  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  gId('pm-close').addEventListener('click', closeModal);
  overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  // Manual model add
  gId('pm-add-manual')?.addEventListener('click', () => {
    const val = gId('pm-manual-model').value.trim();
    if (!val) return;
    const cur = parseModelEntries(gId('pm-models').value);
    if (cur.some(e => e.id.toLowerCase() === val.toLowerCase())) return;
    cur.push({ id: val, name: val, reasoning: false, image: false });
    gId('pm-models').value = JSON.stringify(cur);
    gId('pm-manual-model').value = '';
    pmRenderCards();
  });
  gId('pm-manual-model')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); (gId('pm-add-manual') as HTMLButtonElement)?.click(); }
  });

  // Fetch model via modal picker
  gId('pm-add-model')?.addEventListener('click', async () => {
    const modelsUrl = modelEndpointFrom(gId('pm-url').value, gId('pm-format').value);
    const provider = gId('pm-format').value;
    let token = gId('pm-key').value;
    if (!token) {
      const v = await uiPrompt("API Key", "API Key kosong. Masukkan API Key untuk provider ini:", true);
      if (v && v.trim()) token = v.trim();
    }
    const btn = gId('pm-add-model') as HTMLButtonElement;
    const idle = btn.innerHTML;
    setButton(btn, 'spinner', 'Memuat...');
    btn.disabled = true;
    try {
      if (!(await confirmInsecureUrl(modelsUrl))) return;
      const result = await api.fetchModels(provider, modelsUrl, token);
      if (!result.success) { await uiAlert("Add Models", "Error: " + (result.error || '')); return; }
      const fetched = parseModelList(result.data, provider);
      const current = new Set(parseModelEntries(gId('pm-models').value).map(e => e.id));
      const catalog = [...new Set([...fetched, ...current])];
      const choice = await openModelPickerModal(catalog, current);
      if (!choice) return;
      const existing = parseModelEntries(gId('pm-models').value);
      for (const id of choice) {
        if (!existing.some(e => e.id.toLowerCase() === id.toLowerCase())) {
          existing.push({ id, name: id, reasoning: false, image: false });
        }
      }
      gId('pm-models').value = JSON.stringify(existing);
      pmRenderCards();
    } catch (e) { await uiAlert("Add Models", "Error: " + String(e)); }
    finally { btn.innerHTML = idle; btn.disabled = false; }
  });

  // Toggle all
  gId('pm-toggle-reasoning')?.addEventListener('click', () => {
    const cur = parseModelEntries(gId('pm-models').value);
    const all = cur.every(e => e.reasoning);
    cur.forEach(e => { e.reasoning = !all; });
    gId('pm-models').value = JSON.stringify(cur);
    pmRenderCards();
  });
  gId('pm-toggle-image')?.addEventListener('click', () => {
    const cur = parseModelEntries(gId('pm-models').value);
    const all = cur.every(e => e.image);
    cur.forEach(e => { e.image = !all; });
    gId('pm-models').value = JSON.stringify(cur);
    pmRenderCards();
  });

  // Add header
  gId('pm-add-header')?.addEventListener('click', () => pmAddHeader());

  // Save
  gId('pm-save')?.addEventListener('click', async () => {
    const saveBtn = gId('pm-save') as HTMLButtonElement;
    const prov = {
      id: gId('pm-id').value,
      name: gId('pm-name').value,
      api_url: gId('pm-url').value,
      api_key: gId('pm-key').value,
      format: gId('pm-format').value,
      models: gId('pm-models').value,
      headers: pmCollectHeaders(),
      // Key kosong berarti "pertahankan"; minta hapus hanya bila tadinya terisi.
      clear_key: !!p?.api_key && !gId('pm-key').value.trim(),
    };
    if (!prov.name) { await uiAlert("Provider", "Nama provider wajib diisi."); return; }
    saveBtn.disabled = true;
    const idle = saveBtn.innerHTML;
    setButton(saveBtn, 'spinner', 'Menyimpan...');
    try {
      if (!(await api.saveProvider(prov))) throw new Error('backend menolak penyimpanan (lihat log aplikasi)');
      // Data provider bisa berubah: jangan pakai key sesi & daftar model lama.
      delete providerKeys['custom_' + prov.id];
      forgetModels('custom_' + prov.id);
      loadProviders();
      closeModal();
    } catch (e) { await uiAlert("Provider", "Gagal menyimpan: " + String(e)); }
    finally { saveBtn.innerHTML = idle; saveBtn.disabled = false; }
  });

  // Delete
  gId('pm-delete')?.addEventListener('click', async () => {
    const id = gId('pm-id').value;
    if (!id) return;
    if (!(await uiConfirm("Hapus Provider", "Hapus provider ini?", "Hapus"))) return;
    const delBtn = gId('pm-delete') as HTMLButtonElement;
    delBtn.disabled = true;
    const idle = delBtn.innerHTML;
    setButton(delBtn, 'spinner', 'Menghapus...');
    try {
      await api.deleteProvider(id);
      delete providerKeys['custom_' + id];
      forgetModels('custom_' + id);
      loadProviders();
      closeModal();
    } catch (e) { await uiAlert("Provider", "Gagal menghapus: " + String(e)); }
    finally { delBtn.innerHTML = idle; delBtn.disabled = false; }
  });
}

// btn-new-provider → open empty modal
document.getElementById('btn-new-provider')?.addEventListener('click', () => {
  openProviderModal();
});

// ====================================================================
// Provider — Model Picker Modal, Kartu Model, & Custom Headers
// ====================================================================

interface ModelEntry {
  id: string;       // ID yang dikirim ke API
  name: string;     // nama tampilan
  reasoning: boolean;
  image: boolean;
}

// parseModelEntries membaca kolom models (JSON array) → entri kartu.
function parseModelEntries(raw: string): ModelEntry[] {
  try {
    const arr = JSON.parse(raw || '[]');
    if (!Array.isArray(arr)) return [];
    return arr
      .map((m: any) => ({
        id: String(m?.id ?? '').trim(),
        name: String(m?.name ?? m?.id ?? ''),
        reasoning: !!m?.reasoning,
        image: !!m?.image,
      }))
      .filter(e => e.id);
  } catch {
    return [];
  }
}

// modelIdsFromJSON mengambil daftar ID model dari kolom JSON provider.
function modelIdsFromJSON(raw: string): string[] {
  return parseModelEntries(raw).map(e => e.id);
}

// --- Modal pemilih model (gaya Kilo Code): search + Select all/Deselect all
// + konfirmasi batch "Add N model(s)". Resolve Set pilihan, atau null bila
// dibatalkan — form tidak berubah sebelum user menekan Add.
function openModelPickerModal(models: string[], preselected: Set<string>): Promise<Set<string> | null> {
  return new Promise((resolve) => {
    const sorted = [...new Set(models)].sort();
    const picked = new Set(preselected);

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
      <div class="w-[560px] max-w-[92vw] max-h-[82vh] flex flex-col bg-[#1a1c1c] border border-[#333333] rounded-lg shadow-xl">
        <div class="px-4 py-3 border-b border-[#333333] flex items-center justify-between">
          <span class="font-label-md text-inverse-on-surface font-semibold">Add models</span>
          <span class="text-xs text-[#a0a5b0]">${sorted.length} models found</span>
        </div>
        <div class="p-3 border-b border-[#333333]">
          <input id="prov-modal-search" type="text" placeholder="Cari model..." class="w-full h-8 bg-[#141515] border border-[#333333] rounded px-2 text-body-sm font-body-sm text-inverse-on-surface focus:border-inverse-primary outline-none" />
        </div>
        <div id="prov-modal-list" class="flex-1 min-h-[220px] overflow-y-auto custom-scrollbar p-2 grid grid-cols-1 sm:grid-cols-2 gap-1"></div>
        <div class="px-4 py-3 border-t border-[#333333] flex justify-between items-center gap-2 flex-wrap">
          <div class="flex gap-3">
            <button id="prov-modal-all" type="button" class="text-body-sm font-body-sm text-inverse-primary hover:underline">Select all</button>
            <button id="prov-modal-none" type="button" class="text-body-sm font-body-sm text-[#a0a5b0] hover:underline">Deselect all</button>
          </div>
          <div class="flex gap-2">
            <button id="prov-modal-cancel" type="button" class="px-3 py-1.5 rounded border border-[#333333] text-[#a0a5b0] hover:bg-[#2a2b2d] font-label-md">Cancel</button>
            <button id="prov-modal-add" type="button" class="px-3 py-1.5 rounded bg-inverse-primary text-[#111111] font-label-md font-bold hover:opacity-90">Add model(s)</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const listEl = overlay.querySelector('#prov-modal-list') as HTMLElement;
    const searchInput = overlay.querySelector('#prov-modal-search') as HTMLInputElement;
    const addBtn = overlay.querySelector('#prov-modal-add') as HTMLButtonElement;

    const updateAddLabel = () => { addBtn.textContent = `Add ${picked.size} model(s)`; };

    const renderList = () => {
      const q = searchInput.value.trim().toLowerCase();
      const shown = q ? sorted.filter(m => m.toLowerCase().includes(q)) : sorted;
      listEl.innerHTML = shown.length === 0
        ? '<div class="col-span-full text-center text-[#a0a5b0] text-body-sm py-6">Tidak ada model yang cocok.</div>'
        : shown.map(m =>
            `<label class="flex items-center gap-2 text-body-sm font-body-sm text-inverse-on-surface cursor-pointer hover:bg-[#252728] rounded px-1 py-0.5">
               <input type="checkbox" data-model="${escapeHtml(m)}" ${picked.has(m) ? 'checked' : ''} class="accent-inverse-primary shrink-0">
               <span class="truncate">${escapeHtml(m)}</span>
             </label>`).join('');
      updateAddLabel();
    };

    listEl.addEventListener('change', (e) => {
      const cb = e.target as HTMLInputElement;
      if (cb.type !== 'checkbox' || !cb.dataset.model) return;
      if (cb.checked) picked.add(cb.dataset.model); else picked.delete(cb.dataset.model);
      updateAddLabel();
    });
    searchInput.addEventListener('input', renderList);
    overlay.querySelector('#prov-modal-all')?.addEventListener('click', () => {
      const q = searchInput.value.trim().toLowerCase();
      (q ? sorted.filter(m => m.toLowerCase().includes(q)) : sorted).forEach(m => picked.add(m));
      listEl.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach(cb => { cb.checked = true; });
      updateAddLabel();
    });
    overlay.querySelector('#prov-modal-none')?.addEventListener('click', () => {
      listEl.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach(cb => {
        cb.checked = false;
        if (cb.dataset.model) picked.delete(cb.dataset.model);
      });
      updateAddLabel();
    });

    const close = (result: Set<string> | null) => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      resolve(result);
    };
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close(null); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(null); });
    overlay.querySelector('#prov-modal-cancel')?.addEventListener('click', () => close(null));
    addBtn.addEventListener('click', () => close(new Set(picked)));

    renderList();
    setTimeout(() => searchInput.focus(), 0);
  });
}


document.getElementById('btn-load-tool-example')?.addEventListener('click', () => {
  const exampleTool = [
    {
      "type": "function",
      "function": {
        "name": "get_current_weather",
        "description": "Dapatkan cuaca saat ini untuk lokasi tertentu",
        "parameters": {
          "type": "object",
          "properties": {
            "location": {
              "type": "string",
              "description": "Nama kota dan negara bagian, misal: Jakarta, ID"
            },
            "unit": {
              "type": "string",
              "enum": ["celsius", "fahrenheit"],
              "description": "Sistem suhu yang digunakan."
            }
          },
          "required": ["location"]
        }
      }
    }
  ];
  const toolsJSONEl = document.getElementById('toolsJSON') as HTMLTextAreaElement;
  if (toolsJSONEl) {
    toolsJSONEl.value = JSON.stringify(exampleTool, null, 2);
    toolsJSONEl.rows = 12; // expand the box to show the JSON

    // Populate user prompt if empty
    const userMessageEl = document.getElementById('userMessage') as HTMLTextAreaElement;
    if (userMessageEl && !userMessageEl.value.trim()) {
      userMessageEl.value = "Tolong cek dong cuaca hari ini di kota Tokyo, Jepang. Gunakan celcius ya!";
    }
  }
});

function statusIcon(status: string): string {
  return status === 'SUCCESS' ? 'success' : status === 'CANCELED' ? 'stop' : 'error';
}

async function loadHistory() {
  const tbody = document.getElementById('history-table-body');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-[#a0a5b0]">Loading...</td></tr>';

  try {
    const items = await api.getHistory();
    if (!items || items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7">${emptyState('history', 'Belum ada riwayat', 'Kirim request dari Tester atau Compare.')}</td></tr>`;
      return;
    }

    tbody.innerHTML = items.map((item: any) => {
      const date = parseTimestamp(item.timestamp).toLocaleString();
      const statusColor = item.status === 'SUCCESS' ? 'text-[#3cc23c]' : item.status === 'CANCELED' ? 'text-[#ffb689]' : 'text-[#ff6b6b]';
      return `
        <tr class="border-b border-[#333333] hover:bg-[#1a1c1c] transition-colors">
            <td class="py-3 px-4 text-inverse-on-surface">${date}</td>
            <td class="py-3 px-4">
              <span class="text-inverse-primary">${escapeHtml(item.provider)}</span> / 
              <span class="text-[#a0a5b0]">${escapeHtml(item.model)}</span>
            </td>
            <td class="py-3 px-4 text-[#a0a5b0]">${item.total_tokens || '-'}</td>
            <td class="py-3 px-4 text-[#a0a5b0]">${item.latency_ms}ms</td>
            <td class="py-3 px-4 text-[#a0a5b0]">${item.completion_tokens > 0 && item.latency_ms > 0 ? (item.completion_tokens / (item.latency_ms / 1000)).toFixed(1) : '-'}</td>
            <td class="py-3 px-4 ${statusColor}"><span class="inline-flex items-center gap-1.5">${icon(statusIcon(item.status), 14)}${escapeHtml(item.status)}</span></td>
            <td class="py-3 px-4 text-right">
              <button class="btn-del-history-item p-1 text-[#a0a5b0] hover:text-[#ff6b6b] rounded transition-colors" data-id="${item.id}" title="Delete Item">
                ${icon('trash', 18)}
              </button>
            </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll<HTMLButtonElement>('.btn-del-history-item').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.id || '0');
        if (!id) return;
        if (await uiConfirm("Hapus Riwayat", "Hapus item riwayat ini?", "Hapus")) {
          await api.deleteHistoryItem(id);
          loadHistory();
        }
      };
    });
  } catch (e) {
    console.error("Failed to load history", e);
    tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-[#ff6b6b]">Error loading history.</td></tr>';
  }
}

document.getElementById('btn-refresh-history')?.addEventListener('click', () => loadHistory());

document.getElementById('btn-clear-history')?.addEventListener('click', async () => {
  if (!(await uiConfirm("Hapus Semua Riwayat", "Hapus semua riwayat request?", "Hapus Semua"))) return;
  const btn = document.getElementById('btn-clear-history') as HTMLButtonElement;
  btn.disabled = true;
  const idle = btn.innerHTML;
  setButton(btn, 'spinner', 'Menghapus...');
  try {
    await api.clearHistory();
    setButton(btn, 'success', 'Terhapus');
    loadHistory();
    await new Promise(r => setTimeout(r, 1200));
  } finally {
    btn.innerHTML = idle;
    btn.disabled = false;
  }
});

// --- HTTP Logs ---
let currentLogs: any[] = [];

function prettyBody(raw: string): string {
  if (!raw) return '';
  try { return JSON.stringify(JSON.parse(raw), null, 2); } catch (e) { return raw; }
}

// parseTimestamp menormalkan timestamp sebelum diterjemahkan ke Date.
// Backend menyimpan ISO-8601 UTC (..Z); data lama tanpa zona dianggap UTC
// dengan menambahkan 'Z' agar tidak di-parse sebagai waktu lokal.
function parseTimestamp(ts: string): Date {
  const s = String(ts ?? '').trim();
  if (!s) return new Date(NaN);
  // Bila tidak ada penanda zona (mengandung T) atau hanya tanggal, anggap UTC.
  if (/\d$/.test(s) && !/[Zz]|[+-]\d{2}:\d{2}$/.test(s)) {
    return new Date(s.replace(' ', 'T') + 'Z');
  }
  return new Date(s);
}

// escapeHtml me-escape karakter berbahaya sebelum dimasukkan ke innerHTML.
function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// --- Modal UI kustom (pengganti window.prompt/alert/confirm) ---

type DialogOptions = {
  danger?: boolean; // aksi menghapus: tombol merah
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  inputLabel?: string;   // bila diisi, menampilkan input teks/password
  password?: boolean;
};

// Menampilkan modal kustom. Mengembalikan hasil sesuai kebutuhan:
// - input:  string (nilai input) atau null bila batal
// - alert:  void (resolve saat ditutup)
// - confirm: boolean
function dialogIcon(opts: DialogOptions): string {
  if (opts.danger) return icon('trash', 18, 'text-[#ff6b6b]');
  if (opts.password) return icon('key', 18, 'text-inverse-primary');
  if (opts.inputLabel) return icon('save', 18, 'text-inverse-primary');
  return opts.cancelLabel ? icon('warning', 18, 'text-[#ffb689]') : icon('info', 18, 'text-inverse-primary');
}

function openDialog(opts: DialogOptions): Promise<string | boolean | null> {
  return new Promise((resolve) => {
    const withInput = !!opts.inputLabel;
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
      <div role="dialog" aria-modal="true" aria-label="${escapeHtml(opts.title)}" class="w-[420px] max-w-[90vw] bg-[#1a1c1c] border border-[#333333] rounded-lg shadow-xl">
        <div class="px-4 py-3 border-b border-[#333333] font-label-md text-inverse-on-surface font-semibold flex items-center gap-2">${dialogIcon(opts)} ${escapeHtml(opts.title)}</div>
        <div class="px-4 py-4 flex flex-col gap-3">
          ${opts.message ? `<div class="font-body-sm text-[#a0a5b0]">${escapeHtml(opts.message)}</div>` : ''}
          ${withInput ? `<input id="llm-modal-input" type="${opts.password ? 'password' : 'text'}" class="w-full bg-[#111111] border border-[#333333] rounded p-2 font-code-md text-inverse-on-surface focus:ring-1 focus:ring-inverse-primary outline-none" />` : ''}
        </div>
        <div class="px-4 py-3 border-t border-[#333333] flex justify-end gap-2">
          ${opts.cancelLabel ? `<button id="llm-modal-cancel" class="px-3 py-1.5 rounded border border-[#333333] text-[#a0a5b0] hover:bg-[#2a2b2d] font-label-md">${escapeHtml(opts.cancelLabel)}</button>` : ''}
          <button id="llm-modal-ok" class="px-3 py-1.5 rounded ${opts.danger ? 'bg-[#ff6b6b]' : 'bg-inverse-primary'} text-[#111111] font-label-md font-bold hover:opacity-90">${escapeHtml(opts.confirmLabel || 'OK')}</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const cleanup = (result: string | boolean | null) => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      resolve(result);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') cleanup(null);
      if (ev.key === 'Enter' && withInput) {
        const inp = document.getElementById('llm-modal-input') as HTMLInputElement | null;
        cleanup(inp ? inp.value : null);
      }
    };
    document.addEventListener('keydown', onKey);

    (overlay.querySelector('#llm-modal-ok') as HTMLButtonElement).addEventListener('click', () => {
      if (withInput) {
        const inp = document.getElementById('llm-modal-input') as HTMLInputElement | null;
        cleanup(inp ? inp.value : null);
      } else {
        cleanup(true);
      }
    });
    const cancelBtn = overlay.querySelector<HTMLButtonElement>('#llm-modal-cancel');
    cancelBtn?.addEventListener('click', () => cleanup(withInput ? null : false));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cleanup(withInput ? null : false); });

    // Fokus otomatis ke input bila ada.
    if (withInput) {
      const inp = overlay.querySelector('#llm-modal-input') as HTMLInputElement | null;
      setTimeout(() => { inp && inp.focus(); }, 0);
    } else {
      // Fokus ke pilihan yang aman: Batal untuk konfirmasi, OK untuk info.
      const safe = cancelBtn || overlay.querySelector<HTMLButtonElement>('#llm-modal-ok');
      setTimeout(() => safe?.focus(), 0);
    }
  });
}

function uiAlert(title: string, msg?: string): Promise<void> {
  return openDialog({ title, message: msg, confirmLabel: 'OK', cancelLabel: '' }).then(() => { });
}

function uiConfirm(title: string, msg?: string, okLabel = 'Ya', cancelLabel = 'Batal'): Promise<boolean> {
  return openDialog({ title, message: msg, confirmLabel: okLabel, cancelLabel, danger: okLabel.startsWith('Hapus') }).then((r) => r === true);
}

function uiPrompt(title: string, msg?: string, password = false): Promise<string | null> {
  return openDialog({ title, message: msg, inputLabel: 'input', password, confirmLabel: 'OK', cancelLabel: 'Batal' }).then((r) => (typeof r === 'string' ? r : null));
}

function statusBadgeClass(code: number): string {
  if (code >= 200 && code < 300) return 'bg-[#3cc23c]/15 text-[#3cc23c] border border-[#3cc23c]';
  if (code >= 400) return 'bg-[#ba1a1a]/15 text-[#ff6b6b] border border-[#ba1a1a]';
  return 'bg-[#ffb689]/15 text-[#ffb689] border border-[#ffb689]';
}

async function loadLogs() {
  const list = document.getElementById('logs-list');
  if (!list) { showFatalBar('loadLogs: #logs-list tidak ditemukan'); return; }
  list.innerHTML = '<div class="py-8 text-center text-[#a0a5b0]">Loading logs...</div>';
  document.getElementById('log-detail')?.classList.add('hidden');
  document.getElementById('log-detail-empty')?.classList.remove('hidden');

  try {
    currentLogs = await api.getHttpLogs();
    if (!currentLogs || currentLogs.length === 0) {
      list.innerHTML = emptyState('terminal', 'Belum ada log', 'Kirim request dulu.');
      return;
    }
    list.innerHTML = currentLogs.map((l: any) => {
      const date = parseTimestamp(l.timestamp).toLocaleString();
      const badge = statusBadgeClass(l.status_code);
      return `
        <div class="log-item cursor-pointer p-3 bg-[#141515] border border-[#333333] rounded hover:border-[#555555] transition-colors" data-log-id="${l.id}">
          <div class="flex items-center justify-between gap-2">
            <span class="${badge} px-2 py-0.5 rounded font-code-md text-xs font-bold inline-flex items-center gap-1">${icon(l.status_code >= 200 && l.status_code < 300 ? 'success' : 'error', 12)}${l.status_code || 'ERR'}</span>
            <span class="font-code-md text-xs text-[#a0a5b0]">${l.latency_ms}ms</span>
          </div>
          <div class="mt-1 font-code-md text-xs text-inverse-on-surface truncate">${escapeHtml(l.method)} ${escapeHtml(l.provider)}${l.model ? ' / ' + escapeHtml(l.model) : ''}</div>
          <div class="font-code-md text-xs text-[#a0a5b0] truncate">${date}</div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.log-item').forEach(el => {
      el.addEventListener('click', () => {
        const id = parseInt((el as HTMLElement).getAttribute('data-log-id') || '0');
        showLogDetail(id, el as HTMLElement);
      });
    });
  } catch (e: any) {
    console.error("Failed to load logs", e);
    list.innerHTML = '<div class="py-8 text-center text-[#ff6b6b]">Error loading logs: ' + String(e?.message || e) + '</div>';
  }
}

async function showLogDetail(id: number, el?: HTMLElement) {
  const meta = currentLogs.find(x => x.id === id);
  if (!meta) return;
  document.querySelectorAll('.log-item').forEach(n => n.classList.remove('border-inverse-primary', 'bg-[#1a1c1c]'));
  if (el) { el.classList.add('border-inverse-primary', 'bg-[#1a1c1c]'); }
  document.getElementById('log-detail-empty')?.classList.add('hidden');
  const detail = document.getElementById('log-detail')!;
  detail.classList.remove('hidden');
  detail.classList.add('flex');

  // Badge & meta bisa langsung dari list; body/headers diambil terpisah.
  const badge = document.getElementById('log-d-status')!;
  badge.innerText = String(meta.status_code || 'ERR');
  badge.className = 'px-2 py-0.5 rounded font-code-md text-xs font-bold ' + statusBadgeClass(meta.status_code);
  document.getElementById('log-d-meta')!.textContent = `${meta.method} ${meta.url} · ${parseTimestamp(meta.timestamp).toLocaleString()} · ${meta.latency_ms}ms`;
  document.getElementById('log-d-headers')!.textContent = 'Memuat…';
  document.getElementById('log-d-req')!.textContent = '';
  document.getElementById('log-d-res')!.textContent = '';

  try {
    const l = await api.getHttpLogDetail(id);
    if (!l) {
      document.getElementById('log-d-headers')!.textContent = '(tidak ditemukan)';
      return;
    }
    document.getElementById('log-d-headers')!.textContent = l.request_headers || '(none)';
    document.getElementById('log-d-req')!.textContent = prettyBody(l.request_body) || '(empty)';
    document.getElementById('log-d-res')!.textContent = prettyBody(l.response_body) || '(empty)';
  } catch (e) {
    document.getElementById('log-d-headers')!.textContent = 'Gagal memuat detail: ' + String((e as any)?.message || e);
  }
}

document.getElementById('btn-refresh-logs')?.addEventListener('click', () => loadLogs());

document.getElementById('btn-clear-logs')?.addEventListener('click', async () => {
  if (!(await uiConfirm("Hapus Log", "Hapus semua HTTP logs?", "Hapus"))) return;
  const btn = document.getElementById('btn-clear-logs') as HTMLButtonElement;
  btn.disabled = true;
  const idle = btn.innerHTML;
  setButton(btn, 'spinner', 'Menghapus...');
  try {
    await api.clearHttpLogs();
    setButton(btn, 'success', 'Terhapus');
    loadLogs();
    await new Promise(r => setTimeout(r, 1200));
  } finally {
    btn.innerHTML = idle;
    btn.disabled = false;
  }
});

// Provider change logic

// providerFormat menentukan skema API: id bawaan, kolom format provider kustom,
// atau OpenAI-compatible untuk "Custom Provider" generik.
function providerFormat(provider: string): string {
  if (isBuiltin(provider)) return builtinProviders[provider].format;
  return currentProviders.find(p => 'custom_' + p.id === provider)?.format || 'openai';
}

function providerLabel(provider: string): string {
  if (isBuiltin(provider)) return builtinProviders[provider].label;
  return currentProviders.find(p => 'custom_' + p.id === provider)?.name || 'Custom Provider';
}

// savedModels: daftar yang dikurasi pengguna di form provider.
function savedModels(provider: string): string[] {
  const p = currentProviders.find(x => 'custom_' + x.id === provider);
  return p ? modelIdsFromJSON(p.models || '[]') : [];
}

// modelsFor menggabungkan daftar kurasi pengguna dengan hasil terakhir dari provider.
function modelsFor(provider: string): string[] {
  return [...new Set([...savedModels(provider), ...cachedModels(provider)])];
}

function defaultModel(provider: string): string {
  return lastModel(provider) || savedModels(provider)[0] || '';
}

// extractUsage memisahkan jumlah token input/output/total dari payload respons raw.
// Mendukung OpenAI-style (prompt_tokens/completion_tokens) dan Anthropic
// (input_tokens/output_tokens).
function extractUsage(parsed: any): { prompt: number, completion: number, total: number } {
  const usage = parsed?.usage || {};
  let prompt = usage.prompt_tokens || usage.input_tokens || 0;
  let completion = usage.completion_tokens || usage.output_tokens || 0;
  let total = usage.total_tokens || 0;
  if (!total && (prompt > 0 || completion > 0)) total = prompt + completion;
  return { prompt, completion, total };
}

// extractContent mengambil teks (dan tool calls bila ada) dari payload respons raw
// sesuai format API (hasil providerFormat, bukan id provider) (Anthropic content[] vs OpenAI choices[]).
function extractContent(parsed: any, format: string): { content: string, toolCalls: any } {
  let toolCalls: any = null;
  let content = "";
  if (format === "anthropic" && parsed.content && parsed.content.length > 0) {
    const toolUseBlocks = parsed.content.filter((b: any) => b.type === 'tool_use');
    if (toolUseBlocks.length > 0) {
      toolCalls = toolUseBlocks.map((b: any) => ({
        id: b.id,
        type: "function",
        function: {
          name: b.name,
          arguments: typeof b.input === 'string' ? b.input : JSON.stringify(b.input)
        }
      }));
    }
    const textBlocks = parsed.content.filter((b: any) => b.type === 'text');
    if (textBlocks.length > 0) content = textBlocks[0].text;
  } else if (parsed.choices && parsed.choices.length > 0) {
    const msg = parsed.choices[0].message;
    if (msg) {
      content = msg.content || "";
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        toolCalls = msg.tool_calls;
      }
    } else {
      content = parsed.choices[0].text || "";
    }
  }
  return { content, toolCalls };
}

function normalizeKey(raw: string): string {
  let t = (raw || '').trim();
  if (t.toLowerCase().startsWith('bearer ')) t = t.slice(7).trim();
  return t;
}

// Key yang diketik selama sesi ini, terpisah per provider. Kolom token di Tester
// hanya cerminan provider yang sedang dipilih; jangan membacanya untuk provider
// lain, karena key bisa terkirim ke pihak yang salah.
const providerKeys: Record<string, string> = {};

function resolveToken(provider: string): string {
  const saved = currentProviders.find(p => 'custom_' + p.id === provider)?.api_key;
  return normalizeKey(providerKeys[provider])
    || normalizeKey(saved)
    || normalizeKey(localStorage.getItem('apikey_' + provider) || '');
}

function setProviderKey(provider: string, key: string): void {
  providerKeys[provider] = normalizeKey(key);
  if (providerEl.value === provider) tokenEl.value = providerKeys[provider];
}

// askProviderKey meminta key lewat dialog; string kosong berarti dibatalkan.
async function askProviderKey(provider: string): Promise<string> {
  const v = await uiPrompt('API Key', `API Key kosong. Masukkan API Key untuk ${providerLabel(provider)}:`, true);
  if (v && v.trim()) setProviderKey(provider, v);
  return resolveToken(provider);
}

tokenEl.addEventListener('input', () => { providerKeys[providerEl.value] = tokenEl.value; });
tokenEl.addEventListener('change', () => autoRefreshModels(providerEl.value));

// confirmInsecureUrl menanyakan izin bila URL endpoint tidak memakai HTTPS
// (kecuali localhost untuk pengembangan lokal).
async function confirmInsecureUrl(url: string): Promise<boolean> {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:') return true;
    const host = (u.hostname || '').toLowerCase();
    if (u.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1')) return true;
  } catch {
    return true; // URL tidak valid diserahkan ke validasi lain
  }
  return await uiConfirm('URL Tidak Aman', `URL "${url}" tidak menggunakan HTTPS. Mengirim API key lewat koneksi tidak terenkripsi bisa membahayakan. Tetap lanjut?`, 'Tetap Lanjut');
}

// URL milik "Custom Provider" generik, dipisah agar tidak mewarisi URL provider lain.
let customUrl = '';
urlEl.addEventListener('input', () => { if (providerEl.value === 'custom') customUrl = urlEl.value; });

// renderModelField menampilkan dropdown bila daftar model diketahui, atau input
// teks + tombol Fetch bila belum ada (key belum diisi, atau /models tak tersedia).
function renderModelField(provider: string, want: string): void {
  const models = provider === 'custom' ? [] : modelsFor(provider);
  const known = models.length > 0;
  modelSelect.style.display = known ? 'block' : 'none';
  refreshModelsBtn.style.display = known ? 'flex' : 'none';
  customModelGroup.style.display = known ? 'none' : 'flex';
  modelInput.value = known ? '' : want;
  modelSelect.innerHTML = '';
  if (!known) return;
  if (!want) modelSelect.add(new Option('— Pilih model —', ''));
  // Pilihan yang tidak ada di daftar tetap dipertahankan (alias, model lama),
  // tetapi ditandai agar jelas.
  if (want && !models.includes(want)) modelSelect.add(new Option(`${want} (tidak ada di daftar)`, want));
  models.forEach(m => modelSelect.add(new Option(m, m)));
  modelSelect.value = want;
}

modelSelect.addEventListener('change', () => rememberModel(providerEl.value, modelSelect.value));

// refreshModels mengambil daftar model terbaru dari provider. Pemanggilan ganda
// untuk provider yang sama digabung.
const modelFetches = new Map<string, Promise<boolean>>();
function refreshModels(provider: string, manual: boolean): Promise<boolean> {
  const running = modelFetches.get(provider);
  if (running) return running;
  const job = (async () => {
    const setStatus = (text: string) => {
      if (providerEl.value !== provider) return;
      modelListStatus.textContent = text;
      modelListStatus.title = text;
    };
    try {
      const format = providerFormat(provider);
      const chatUrl = isBuiltin(provider) ? builtinProviders[provider].url
        : provider === 'custom' ? urlEl.value
          : currentProviders.find(p => 'custom_' + p.id === provider)?.api_url || '';
      if (!chatUrl) throw new Error('API URL wajib diisi.');
      const url = modelEndpointFrom(chatUrl, format);
      let token = resolveToken(provider);
      // Provider kustom boleh tanpa key (mis. server lokal).
      if (!token && isBuiltin(provider)) {
        token = manual ? await askProviderKey(provider) : '';
        if (!token) return false;
      }
      if (manual && !(await confirmInsecureUrl(url))) return false;

      setStatus('Memuat daftar model...');
      const result = await api.fetchModels(provider, url, token);
      if (!result.success) throw new Error(result.error || 'gagal mengambil daftar model');
      const ids = parseModelList(result.data, format);

      if (provider === 'custom') {
        // URL generik bisa berganti-ganti, jadi hasilnya tidak disimpan.
        fetchedModelsSelect.innerHTML = '<option value="" disabled selected>-- Pilih Model --</option>';
        ids.forEach(id => fetchedModelsSelect.add(new Option(id, id)));
        if (providerEl.value === provider) fetchedModelsSelect.style.display = 'block';
      } else {
        saveModels(provider, ids, parseModelPrices(result.data));
        if (providerEl.value === provider) renderModelField(provider, getSelectedModel() || defaultModel(provider));
        refreshCompareModelFields(provider);
      }
      setStatus(`${ids.length} model`);
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setStatus('Gagal memuat model');
      if (manual) await uiAlert('Daftar Model', `${providerLabel(provider)}: ${msg}`);
      else console.warn('[Models]', provider, msg);
      return false;
    }
  })();
  modelFetches.set(provider, job);
  void job.finally(() => modelFetches.delete(provider));
  return job;
}

// autoRefreshModels memperbarui daftar provider bawaan sekali per key per sesi,
// sehingga model baru muncul tanpa perlu memperbarui aplikasi.
const autoRefreshed: Record<string, string> = {};
function autoRefreshModels(provider: string): void {
  if (!isBuiltin(provider)) return;
  const token = resolveToken(provider);
  if (!token || autoRefreshed[provider] === token) return;
  autoRefreshed[provider] = token;
  void refreshModels(provider, false);
}

providerEl.addEventListener('change', () => {
  const provider = providerEl.value;
  updateHeaderProvider();
  modelListStatus.textContent = '';
  fetchedModelsSelect.style.display = 'none';
  urlGroupEl.style.display = provider === 'custom' ? 'flex' : 'none';
  urlEl.value = isBuiltin(provider) ? builtinProviders[provider].url
    : provider === 'custom' ? customUrl
      : currentProviders.find(p => 'custom_' + p.id === provider)?.api_url || '';
  tokenEl.value = resolveToken(provider);
  renderModelField(provider, defaultModel(provider));
  autoRefreshModels(provider);
});

refreshModelsBtn.addEventListener('click', () => { void withBusy(refreshModelsBtn, () => refreshModels(providerEl.value, true)); });
fetchModelsBtn.addEventListener('click', () => { void withBusy(fetchModelsBtn, () => refreshModels(providerEl.value, true)); });

async function withBusy(btn: HTMLButtonElement, run: () => Promise<unknown>): Promise<void> {
  btn.disabled = true;
  btn.style.opacity = '0.5';
  try { await run(); } finally { btn.disabled = false; btn.style.opacity = ''; }
}

fetchedModelsSelect.addEventListener('change', () => {
  if (fetchedModelsSelect.value) {
    modelInput.value = fetchedModelsSelect.value;
  }
});

// Event Listeners for Sliders
tempEl.addEventListener('input', () => tempVal.innerText = tempEl.value);
topPEl.addEventListener('input', () => topPVal.innerText = topPEl.value);

tabs.forEach(tab => {
  tab.addEventListener('click', (e) => {
    const targetEl = (e.target as HTMLElement).closest('.tab') as HTMLElement;
    if (!targetEl) return;
    tabs.forEach(t => {
      t.classList.remove('active', 'bg-[#333333]', 'shadow-sm', 'text-inverse-on-surface');
      t.classList.add('text-[#a0a5b0]');
    });
    respPanels.forEach(v => v.classList.remove('active'));
    const target = targetEl.getAttribute('data-target');
    targetEl.classList.add('active', 'bg-[#333333]', 'shadow-sm', 'text-inverse-on-surface');
    targetEl.classList.remove('text-[#a0a5b0]');
    const pane = document.getElementById(target!);
    if (pane) pane.classList.add('active');
  });
});

// Get selected model helper
function getSelectedModel(): string {
  // Hanya kontrol yang terlihat yang mewakili pilihan pengguna.
  return modelSelect.style.display === 'none' ? modelInput.value.trim() : modelSelect.value;
}

// Send Request
let isProcessing = false;
let chatHistory: any[] = [];

sendBtn.addEventListener('click', async () => {
  if (isProcessing) return;
  const provider = providerEl.value;
  let url = urlEl.value;
  let token = resolveToken(provider);
  // Provider kustom boleh tanpa key (mis. Ollama, atau auth lewat custom header).
  if (!token && isBuiltin(provider)) {
    token = await askProviderKey(provider);
    autoRefreshModels(provider);
  }

  // Auto-fix URL bila pengguna hanya memberikan base /v1 endpoint
  const normalizedUrl = normalizeChatUrl(url, providerFormat(provider));
  if (normalizedUrl !== url) {
    url = normalizedUrl;
    // Update the input field so the user sees the correction
    urlEl.value = url;
    if (provider === 'custom') customUrl = url;
  }
  const model = getSelectedModel();
  const temp = Number.isFinite(parseFloat(tempEl.value)) ? parseFloat(tempEl.value) : 0.7;
  const topP = Number.isFinite(parseFloat(topPEl.value)) ? parseFloat(topPEl.value) : 1;
  let maxTokens = parseInt(maxTokensEl.value);
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) maxTokens = 1024;
  const systemPrompt = systemPromptEl.value;
  const userMessage = userMessageEl.value;
  const toolsJSON = toolsJSONEl.value;
  const stopSequences = stopSequencesEl ? stopSequencesEl.value : '';

  if (!url || !userMessage || !model) {
    await uiAlert("Send Request", "URL, Model, dan User Message wajib diisi!");
    return;
  }

  if (!token && isBuiltin(provider)) {
    await uiAlert("Send Request", "API Key diperlukan untuk mengirim request!");
    return;
  }

  if (!(await confirmInsecureUrl(url))) return;
  rememberModel(provider, model);

  isProcessing = true;
  sendBtn.disabled = true;
  const idleSend = sendBtn.innerHTML;
  setButton(sendBtn, 'spinner', 'Memproses...');

  // Clear chat history for a new run since we only have 1 input box.
  chatHistory = [];
  if (userMessage.trim()) {
    chatHistory.push({ role: 'user', content: userMessage });
  }

  // Clear metric UI
  metricTokens.innerText = '-';
  metricLatency.innerText = '-';
  metricTps.innerText = '-';
  metricStatus.innerText = 'Fetching...';
  metricStatus.className = 'font-bold text-[#a0a5b0]';
  updateHeaderStatus('fetching');

  let loopCount = 0;
  const MAX_LOOPS = 5; // safety limit
  let totalLatency = 0;
  let totalTokens = 0;
  let outputTokens = 0;
  let finished = false;
  const notes = new Set<string>();

  const showStatus = (label: string, state: 'ready' | 'error') => {
    metricStatus.innerText = label;
    metricStatus.className = 'font-bold ' + (state === 'ready' ? 'text-[#3cc23c]' : 'text-[#ff6b6b]');
    updateHeaderStatus(state);
  };
  // showFailure mempertahankan percakapan yang sudah ada (mis. gagal di putaran
  // tool ke-2) dan menambahkan pesan errornya.
  const showFailure = async (message: string) => {
    showStatus('ERROR', 'error');
    const error = DOMPurify.sanitize(`<p class="error">${escapeHtml(message)}</p>`);
    if (chatHistory.some(m => m.role === 'assistant')) {
      await renderChatUI();
      markdownView.insertAdjacentHTML('beforeend', error);
    } else {
      markdownView.innerHTML = error;
    }
  };

  const renderChatUI = async () => {
    let html = '<div class="flex flex-col gap-4">';
    const empty = html;
    notes.forEach(n => { html += `<div class="text-body-sm text-[#ffb689]">Catatan: ${escapeHtml(n)}</div>`; });
    for (const msg of chatHistory) {
      if (msg.role === 'user') continue; // Hide user prompt to avoid redundancy with the left panel
      if (msg.role === 'assistant') {
        html += `<div class="bg-[#1e1e1e] p-4 rounded-lg border border-[#333] shadow-md flex flex-col gap-2">
            <div class="text-xs text-inverse-primary font-bold uppercase tracking-wider flex items-center gap-1">
              ${icon('robot', 14)} Assistant
            </div>`;
        if (msg.content) {
          html += `<div class="prose prose-invert max-w-none text-body-md">${DOMPurify.sanitize(await marked.parse(msg.content))}</div>`;
        }
        if (msg.tool_calls) {
          for (const tc of msg.tool_calls) {
            html += `<div class="bg-[#2a2b2d] p-3 rounded-lg border border-[#444] mt-2">
                    <div class="text-xs text-[#a0a5b0] font-bold mb-2 flex items-center gap-1">
                      ${icon('wrench', 14)} Tool Call
                    </div>
                    <div class="font-code-md text-code-sm text-[#4CAF50] break-all">${escapeHtml(tc.function.name)}(${escapeHtml(tc.function.arguments || "")})</div>
                </div>`;
          }
        }
        html += `</div>`;
      } else if (msg.role === 'tool') {
        html += `<div class="bg-[#1a1c1c] p-3 rounded-lg border border-[#333] opacity-80 ml-6 flex flex-col gap-1">
            <div class="text-xs text-[#a0a5b0] font-bold flex items-center gap-1">
              ${icon('tool-result', 14)} Tool Result
            </div>
            <div class="font-code-md text-code-sm text-inverse-on-surface break-all">${escapeHtml(msg.content)}</div>
        </div>`;
      }
    }

    if (html === empty) {
      html += '<div class="text-[#a0a5b0] italic">No response to display.</div>';
    }
    html += '</div>';
    markdownView.innerHTML = html;
  };

  markdownView.innerHTML = `<div class="loader flex items-center gap-2">${icon('spinner', 16, 'icon-spin')} Menunggu respons...</div>`;

  try {
    while (loopCount < MAX_LOOPS) {
      loopCount++;
      const iterStartTime = performance.now();

      const messagesJSON = JSON.stringify(chatHistory);

      const result = await api.sendRequest(provider, url, token, model, systemPrompt, messagesJSON, temp, maxTokens, topP, toolsJSON, stopSequences);
      const iterLatency = (performance.now() - iterStartTime) / 1000;
      totalLatency += iterLatency;
      metricLatency.innerText = totalLatency.toFixed(2) + 's';

      if (!result.success) {
        await showFailure('API Error: ' + (result.error || 'Unknown error'));
        jsonCode.innerText = result.data || result.error;
        finished = true;
        break;
      }
      (result.notes || []).forEach((n: string) => notes.add(n));

      let parsed: any;
      try {
        parsed = JSON.parse(result.data);
      } catch {
        await showFailure('Respons server bukan JSON. Periksa API URL; isi lengkapnya ada di tab JSON.');
        jsonCode.innerText = result.data;
        finished = true;
        break;
      }
      jsonCode.innerText = JSON.stringify(parsed, null, 2);
      showStatus('HTTP 200', 'ready');

      // Metrik dijumlahkan untuk semua putaran tool. Kecepatan hanya menghitung
      // token keluaran, karena token prompt tidak dihasilkan model.
      const { total, completion } = extractUsage(parsed);
      totalTokens += total;
      outputTokens += completion;
      metricTokens.innerText = String(totalTokens || '-');
      metricTps.innerText = outputTokens > 0 && totalLatency > 0 ? (outputTokens / totalLatency).toFixed(1) : '-';

      const { content, toolCalls } = extractContent(parsed, providerFormat(provider));

      // Add Assistant message
      const assistantMsg: any = { role: "assistant", content: content };
      if (toolCalls) {
        assistantMsg.tool_calls = toolCalls;
      }
      chatHistory.push(assistantMsg);
      await renderChatUI();

      // Execute Tools if any
      if (toolCalls && toolCalls.length > 0) {
        markdownView.innerHTML += '<div class="loader text-sm mt-4 text-[#a0a5b0]">Executing tools...</div>';

        for (const tc of toolCalls) {
          const funcName = tc.function.name;
          let funcArgs = {};
          try { funcArgs = JSON.parse(tc.function.arguments || "{}"); } catch (e) { }

          let resultStr = "";
          if (Object.prototype.hasOwnProperty.call(toolExecutors, funcName)) {
            try {
              const res = await toolExecutors[funcName](funcArgs);
              resultStr = typeof res === 'string' ? res : JSON.stringify(res);
            } catch (e) {
              resultStr = `Error executing tool: ${e}`;
            }
          } else {
            resultStr = `Tool ${funcName} not implemented in local frontend registry.`;
          }

          chatHistory.push({
            role: "tool",
            tool_call_id: tc.id,
            content: resultStr
          });
        }
        await renderChatUI();
        markdownView.innerHTML += '<div class="loader text-sm mt-4 text-[#a0a5b0]">Waiting for LLM response...</div>';
        // Loop continues to send tool results to LLM
      } else {
        // No tool calls, finish
        finished = true;
        break;
      }
    }
    if (!finished) {
      await renderChatUI(); // buang indikator "Waiting for LLM response..."
      markdownView.insertAdjacentHTML('beforeend', `<p class="mt-4 text-[#ffb689]">Dihentikan: model terus memanggil tool setelah ${MAX_LOOPS} putaran.</p>`);
    }

  } catch (err) {
    await showFailure('Internal Error: ' + String(err));
    jsonCode.innerText = String(err);
  } finally {
    isProcessing = false;
    sendBtn.disabled = false;
    sendBtn.innerHTML = idleSend;
  }
});
// --- Save Preset Logic ---
savePresetBtn.addEventListener('click', async () => {
  const name = await uiPrompt('Simpan Preset', 'Nama preset:');
  if (!name || !name.trim()) return;

  const provider = providerEl.value;
  const url = urlEl.value;
  const model = getSelectedModel();
  const systemPrompt = systemPromptEl.value;
  const temperature = parseFloat(tempEl.value);
  const maxTokens = parseInt(maxTokensEl.value);
  const topP = parseFloat(topPEl.value);
  const stopSequences = stopSequencesEl ? stopSequencesEl.value : '';
  const toolsJSON = toolsJSONEl ? toolsJSONEl.value.trim() : '';

  savePresetBtn.disabled = true;
  const idle = savePresetBtn.innerHTML;
  setButton(savePresetBtn, 'spinner', 'Menyimpan...');
  try {
    const result = await api.savePreset(name.trim(), provider, url, model, systemPrompt, temperature, maxTokens, topP, stopSequences, toolsJSON);
    if (result.success) {
      if (result.notes?.length) await uiAlert('Simpan Preset', result.notes.join('\n'));
      setButton(savePresetBtn, 'success', 'Tersimpan');
      await populatePresets();
      currentActivePreset = name.trim();
      await populatePresets();
      await new Promise(r => setTimeout(r, 1500));
    } else {
      await uiAlert('Simpan Preset', 'Failed to save preset: ' + (result.error || ''));
    }
  } catch (e) {
    await uiAlert('Simpan Preset', 'Error saving preset: ' + String(e));
  } finally {
    savePresetBtn.innerHTML = idle;
    savePresetBtn.disabled = false;
  }
});

const presetMenuBtn = document.getElementById('btn-preset-menu');
const presetPopover = document.getElementById('preset-popover');
const presetListSubmenu = document.getElementById('preset-list-submenu');
const deletePresetBtn = document.getElementById('deletePresetBtn') as HTMLButtonElement;
const btnSelectPresetMenu = document.getElementById('btn-select-preset-menu');
const presetSelectWrapper = document.getElementById('preset-select-wrapper');

let currentActivePreset: string | null = null;

presetMenuBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  presetPopover?.classList.toggle('hidden');
  presetPopover?.classList.toggle('flex');
  presetListSubmenu?.classList.add('hidden');
  presetListSubmenu?.classList.remove('flex');
});

document.addEventListener('click', (e) => {
  if (!presetMenuBtn?.contains(e.target as Node) && !presetPopover?.contains(e.target as Node)) {
    presetPopover?.classList.add('hidden');
    presetPopover?.classList.remove('flex');
    presetListSubmenu?.classList.add('hidden');
    presetListSubmenu?.classList.remove('flex');
  }
});

// Toggle via Klik agar tidak bergantung pada hover yang mudah lepas
btnSelectPresetMenu?.addEventListener('click', (e) => {
  e.stopPropagation();
  presetListSubmenu?.classList.toggle('hidden');
  presetListSubmenu?.classList.toggle('flex');
});

// Dukung hover dengan bridge wrapper tanpa gap + timeout aman agar kursor leluasa menyeberang
let presetCloseTimeout: number | null = null;

presetSelectWrapper?.addEventListener('mouseenter', () => {
  if (presetCloseTimeout) {
    clearTimeout(presetCloseTimeout);
    presetCloseTimeout = null;
  }
  presetListSubmenu?.classList.remove('hidden');
  presetListSubmenu?.classList.add('flex');
});

presetSelectWrapper?.addEventListener('mouseleave', () => {
  presetCloseTimeout = window.setTimeout(() => {
    presetListSubmenu?.classList.add('hidden');
    presetListSubmenu?.classList.remove('flex');
  }, 250);
});

// --- Load Preset Logic ---
let currentPresets: any[] = [];

async function populatePresets() {
  try {
    const res = await api.loadPresets();
    if (!presetListSubmenu) return;
    const innerContainer = presetListSubmenu.querySelector('div') || presetListSubmenu;
    if (!res.success) {
      innerContainer.innerHTML = `<div class="px-4 py-2 text-xs text-[#ff6b6b]">${escapeHtml(res.error || 'Preset gagal dibaca')}</div>`;
      return;
    }
    currentPresets = JSON.parse(res.data);
    innerContainer.innerHTML = '';
    if (currentPresets.length === 0) {
      innerContainer.innerHTML = '<div class="px-4 py-2 text-xs text-[#a0a5b0]">No presets</div>';
    } else {
      currentPresets.forEach(p => {
        const btn = document.createElement('button');
        btn.className = "w-full text-left px-4 py-2 hover:bg-[#252728] text-body-sm text-inverse-on-surface flex items-center justify-between group/item";
        btn.innerHTML = `<span>${escapeHtml(p.name)}</span>`;
        if (p.name === currentActivePreset) {
          btn.innerHTML += `${icon('check', 14, 'text-inverse-primary')}`;
        }
        btn.onclick = async () => {
          await applyPreset(p);
          presetPopover?.classList.add('hidden');
          presetPopover?.classList.remove('flex');
          presetListSubmenu?.classList.add('hidden');
          presetListSubmenu?.classList.remove('flex');
        };
        innerContainer.appendChild(btn);
      });
    }
  } catch (e) {
    console.warn('[Presets] Failed to populate dropdown:', e);
  }
}

async function applyPreset(p: any) {
  currentActivePreset = p.name;

  if (!Array.from(providerEl.options).some(o => o.value === p.provider)) {
    await loadProviders();
  }
  const found = Array.from(providerEl.options).some(o => o.value === p.provider);
  // Provider yang hilang dimuat sebagai "Custom Provider", bukan memakai provider
  // (beserta key-nya) yang kebetulan sedang aktif.
  const provider = found ? p.provider : 'custom';
  if (provider === 'custom') {
    const originOf = (u: string) => { try { return new URL(u).origin; } catch { return ''; } };
    if (originOf(p.url || '') !== originOf(customUrl)) delete providerKeys.custom;
    customUrl = p.url || '';
  }
  // URL provider lain selalu mengikuti datanya sekarang, bukan salinan di preset.
  providerEl.value = provider;
  providerEl.dispatchEvent(new Event('change'));
  renderModelField(provider, p.model || '');
  if (!found) {
    await uiAlert('Load Preset', `Provider "${p.provider}" tidak ditemukan lagi. Preset dimuat sebagai Custom Provider; isi API Key secara manual.`);
  }
  setSystemPrompt(p.system_prompt || '');
  tempEl.value = String(p.temperature ?? 0.7); tempVal.innerText = tempEl.value;
  maxTokensEl.value = String(p.max_tokens ?? 1024);
  topPEl.value = String(p.top_p ?? 1); topPVal.innerText = topPEl.value;
  if (stopSequencesEl) stopSequencesEl.value = p.stop_sequences || '';
  if (toolsJSONEl) toolsJSONEl.value = p.tools_json || '';

  await populatePresets(); // Refresh active checkmark
}

deletePresetBtn?.addEventListener('click', async () => {
  if (!currentActivePreset) {
    await uiAlert('Delete Preset', 'Silakan pilih preset terlebih dahulu sebelum menghapus.');
    return;
  }
  if (await uiConfirm('Delete Preset', `Hapus preset "${currentActivePreset}"?`, 'Hapus')) {
    deletePresetBtn.disabled = true;
    const idle = deletePresetBtn.innerHTML;
    setButton(deletePresetBtn, 'spinner', 'Menghapus...');
    try {
      const res = await api.deletePreset(currentActivePreset);
      if (res?.success) {
        currentActivePreset = null;
        setButton(deletePresetBtn, 'success', 'Terhapus');
        await populatePresets();
        await new Promise(r => setTimeout(r, 1200));
      } else {
        await uiAlert('Delete Preset', 'Gagal menghapus preset: ' + (res?.error || ''));
      }
    } catch (e) {
      await uiAlert('Delete Preset', 'Error: ' + String(e));
    } finally {
      deletePresetBtn.innerHTML = idle;
      deletePresetBtn.disabled = false;
    }
  }
});


// --- Dynamic Tool Calls Logic ---
const tabToolsVisual = document.getElementById('tab-tools-visual') as HTMLButtonElement;
const tabToolsJson = document.getElementById('tab-tools-json') as HTMLButtonElement;
const viewToolsVisual = document.getElementById('tools-view-visual') as HTMLDivElement;
const viewToolsJson = document.getElementById('tools-view-json') as HTMLDivElement;
const toolSelect = document.getElementById('tool-select') as HTMLSelectElement;
const toolFormContainer = document.getElementById('tool-form-container') as HTMLDivElement;
const btnRunVisualTool = document.getElementById('btn-run-visual-tool') as HTMLButtonElement;

// Tool Calls collapsible toggle
const toolsToggle = document.getElementById('tools-toggle') as HTMLButtonElement;
const toolsContent = document.getElementById('tools-content') as HTMLElement;
const toolsChevron = document.getElementById('tools-chevron') as HTMLElement;
toolsToggle?.addEventListener('click', () => {
  const isOpen = !toolsContent.classList.contains('hidden');
  if (isOpen) {
    toolsContent.classList.add('hidden');
    toolsChevron.style.transform = '';
  } else {
    toolsContent.classList.remove('hidden');
    toolsChevron.style.transform = 'rotate(180deg)';
  }
});

// Tab toggling
tabToolsVisual?.addEventListener('click', () => {
  tabToolsVisual.classList.replace('text-[#a0a5b0]', 'text-inverse-primary');
  tabToolsVisual.classList.replace('border-transparent', 'border-inverse-primary');
  tabToolsJson.classList.replace('text-inverse-primary', 'text-[#a0a5b0]');
  tabToolsJson.classList.replace('border-inverse-primary', 'border-transparent');
  viewToolsVisual.classList.remove('hidden');
  viewToolsVisual.classList.add('flex');
  viewToolsJson.classList.add('hidden');
  viewToolsJson.classList.remove('flex');
});

tabToolsJson?.addEventListener('click', () => {
  tabToolsJson.classList.replace('text-[#a0a5b0]', 'text-inverse-primary');
  tabToolsJson.classList.replace('border-transparent', 'border-inverse-primary');
  tabToolsVisual.classList.replace('text-inverse-primary', 'text-[#a0a5b0]');
  tabToolsVisual.classList.replace('border-inverse-primary', 'border-transparent');
  viewToolsJson.classList.remove('hidden');
  viewToolsJson.classList.add('flex');
  viewToolsVisual.classList.add('hidden');
  viewToolsVisual.classList.remove('flex');
});

// Populate Tool Select
if (toolSelect && toolRegistry) {
  toolRegistry.forEach((tool, idx) => {
    const option = document.createElement('option');
    option.value = idx.toString();
    option.textContent = tool.function.name;
    toolSelect.appendChild(option);
  });

  toolSelect.addEventListener('change', () => {
    toolFormContainer.innerHTML = '';
    if (!toolSelect.value) {
      toolFormContainer.classList.add('hidden');
      btnRunVisualTool.classList.add('hidden');
      return;
    }

    const tool = toolRegistry[parseInt(toolSelect.value)];
    if (!tool) return;

    toolFormContainer.classList.remove('hidden');
    btnRunVisualTool.classList.remove('hidden');

    const schema = tool.function;

    // Render Header
    const header = document.createElement('div');
    header.className = 'mb-2 border-b border-[#333333] pb-2';
    header.innerHTML = `
            <div class="font-bold text-inverse-on-surface">${escapeHtml(schema.name)}</div>
            <div class="text-xs text-[#a0a5b0] mt-1">${escapeHtml(schema.description)}</div>
        `;
    toolFormContainer.appendChild(header);

    // Render Fields
    const props = schema.parameters.properties;
    const requiredFields = schema.parameters.required || [];

    for (const [key, prop] of Object.entries(props)) {
      const isReq = requiredFields.includes(key);
      const labelStr = prop.uiLabel || key;

      const fieldWrapper = document.createElement('div');
      fieldWrapper.className = 'flex flex-col gap-1';

      const label = document.createElement('label');
      label.className = 'font-label-md text-label-md text-inverse-on-surface font-medium';
      label.innerHTML = `${escapeHtml(labelStr)} ${isReq ? '<span class="text-[#ff6b6b]">*</span>' : ''}`;
      fieldWrapper.appendChild(label);

      // Build input based on type/enum
      let inputEl: HTMLElement;
      if (prop.enum && prop.enum.length > 0) {
        const sel = document.createElement('select');
        sel.className = 'w-full bg-[#1a1c1c] border border-[#333333] rounded p-2 text-code-md text-inverse-on-surface focus:border-inverse-primary outline-none dev-input';
        sel.dataset.key = key;
        if (isReq) sel.required = true;

        prop.enum.forEach(e => {
          const opt = document.createElement('option');
          opt.value = e;
          opt.textContent = (prop.uiEnumLabels && prop.uiEnumLabels[e]) ? prop.uiEnumLabels[e] : e;
          sel.appendChild(opt);
        });
        inputEl = sel;
      } else if (prop.type === 'number' || prop.type === 'integer') {
        const inp = document.createElement('input');
        inp.type = 'number';
        inp.className = 'w-full bg-[#1a1c1c] border border-[#333333] rounded p-2 text-code-md text-inverse-on-surface focus:border-inverse-primary outline-none dev-input';
        inp.dataset.key = key;
        if (isReq) inp.required = true;
        if (prop.description) inp.placeholder = prop.description;
        inputEl = inp;
      } else if (prop.type === 'boolean') {
        const inp = document.createElement('input');
        inp.type = 'checkbox';
        inp.className = 'accent-inverse-primary w-4 h-4 rounded cursor-pointer';
        inp.dataset.key = key;
        inputEl = inp;
      } else {
        // String or default
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'w-full bg-[#1a1c1c] border border-[#333333] rounded p-2 text-code-md text-inverse-on-surface focus:border-inverse-primary outline-none dev-input';
        inp.dataset.key = key;
        if (isReq) inp.required = true;
        if (prop.description) inp.placeholder = prop.description;
        inputEl = inp;
      }
      fieldWrapper.appendChild(inputEl);
      toolFormContainer.appendChild(fieldWrapper);
    }
  });
}

// Run Visual Tool logic
btnRunVisualTool?.addEventListener('click', async () => {
  if (!toolSelect.value) return;
  const tool = toolRegistry[parseInt(toolSelect.value)];
  if (!tool) return;

  const schema = tool.function;
  const requiredFields = schema.parameters.required || [];

  // Validate and collect
  let hasError = false;
  const args: Record<string, any> = {};
  const inputs = toolFormContainer.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-key]');

  inputs.forEach(el => {
    const key = el.dataset.key!;
    let val: any = el.value.trim();

    if (el.type === 'checkbox') {
      val = (el as HTMLInputElement).checked;
    } else if (el.type === 'number') {
      val = val ? Number(val) : '';
    }

    if (requiredFields.includes(key) && (val === '' || val === null || val === undefined)) {
      el.classList.add('border-[#ba1a1a]');
      hasError = true;
    } else {
      el.classList.remove('border-[#ba1a1a]');
      if (val !== '') {
        args[key] = val;
      }
    }
  });

  if (hasError) {
    // Find a way to show error, maybe a small shake or red text
    console.warn('Validation error');
    return;
  }

  // Construct Prompt
  const argStrings = Object.entries(args).map(([k, v]) => `- ${k}: ${v}`).join('\n');
  const prompt = `Please use the tool '${schema.name}' with the following parameters:\n${argStrings}`;

  // Update main UI fields
  const toolsJSONEl = document.getElementById('toolsJSON') as HTMLTextAreaElement;
  const userMessageEl = document.getElementById('userMessage') as HTMLTextAreaElement;
  if (toolsJSONEl) toolsJSONEl.value = JSON.stringify([tool], null, 2);
  if (userMessageEl) userMessageEl.value = prompt;

  // Hit main send request button
  const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;
  if (sendBtn) {
    sendBtn.click();
  }
});

// --- Startup init ---
(async () => {
  try {
    const result = await api.loadPresets();
    if (result.success) {
      const presets = JSON.parse(result.data);
      console.log('[Presets] Loaded', presets.length, 'preset(s):', presets.map((p: any) => p.name));
    }
  } catch (e) {
    console.warn('[Presets] Could not load presets:', e);
  }
  providerEl.dispatchEvent(new Event('change')); // isi URL & model awal
  await loadProviders();
  await populatePresets();
})();

// Expose DeletePreset to window for future use from settings page
(window as any).__llmDeletePreset = async (name: string) => {
  const result = await api.deletePreset(name);
  console.log('[Preset] Delete result:', result);
  return result;
};

// ====================================================================
// Compare Models — grid & run sequential
// ====================================================================
interface CompareSlot {
  id: string;
  provider: string;
  model: string;
  isProcessing: boolean;
  history: { role: string, content: string, html?: string }[];
  // State run disimpan di model (bukan dataset DOM) agar bertahan saat grid
  // dibangun ulang — mis. pengguna pindah halaman yang memicu loadProviders.
  liveText: string;
  statusState: 'idle' | 'streaming' | 'done' | 'error';
  statusLabel: string;
  // ID stream yang sedang berjalan, unik per pengiriman. Potongan dari ID lain
  // (stream lama atau yang dibatalkan) diabaikan.
  runID: string;
}

const compareGrid = document.getElementById('compare-grid');
const comparePromptEl = document.getElementById('compare-prompt') as HTMLTextAreaElement;
const compareRunAllBtn = document.getElementById('compare-run-all') as HTMLButtonElement;
const compareAddModelBtn = document.getElementById('compare-add-model') as HTMLButtonElement;

let compareSlots: CompareSlot[] = [];
let compareSeq = 0;
let compareRunning = false;

function compareProviderOptions(selected?: string): string {
  let html = '<option value="">— Pilih Provider —</option>';
  Object.keys(builtinProviders).forEach(k => {
    const label = builtinProviders[k].label;
    const sel = selected === k ? ' selected' : '';
    html += `<option value="${k}"${sel}>${label}</option>`;
  });
  currentProviders.forEach((p: any) => {
    const val = 'custom_' + p.id;
    const sel = selected === val ? ' selected' : '';
    html += `<option value="${escapeHtml(val)}"${sel}>${escapeHtml(p.name)} (custom)</option>`;
  });
  return html;
}

// refreshCompareProviderOptions menyegarkan opsi dropdown provider di semua
// panel Compare yang sudah ada tanpa membangun ulang grid — aman dipanggil
// kapan pun, termasuk saat stream sedang berjalan.
function refreshCompareProviderOptions(): void {
  compareGrid?.querySelectorAll<HTMLSelectElement>('select.cmp-provider').forEach(sel => {
    sel.innerHTML = compareProviderOptions(sel.value);
  });
}

// refreshCompareModelFields memperbarui kontrol model pada panel yang memakai
// provider tersebut tanpa membangun ulang grid (aman saat stream berjalan).
function refreshCompareModelFields(provider: string): void {
  compareSlots.filter(s => s.provider === provider).forEach(slot => {
    const wrap = compareGrid?.querySelector(`[data-slot="${slot.id}"] [data-cmp-model-wrap]`);
    if (wrap) wrap.innerHTML = compareModelFieldHTML(slot);
  });
}

function compareUrlFor(provider: string): string {
  if (isBuiltin(provider)) return builtinProviders[provider].url;
  const p = currentProviders.find(x => 'custom_' + x.id === provider);
  return p ? normalizeChatUrl(p.api_url || '', providerFormat(provider)) : '';
}

// compareModelFieldHTML: <select> bila daftar model diketahui, atau input teks
// bila belum, plus tombol untuk mengambil daftar terbaru dari provider.
function compareModelFieldHTML(slot: CompareSlot): string {
  const models = modelsFor(slot.provider);
  const base = 'flex-1 min-w-0 bg-[#111111] border border-[#333333] rounded h-8 py-1 px-2 font-body-sm text-inverse-on-surface outline-none';
  let field: string;
  if (models.length > 0) {
    const option = (value: string, label: string) => `<option value="${escapeHtml(value)}"${slot.model === value ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    let options = models.map(m => option(m, m)).join('');
    if (!slot.model) options = option('', '— Pilih model —') + options;
    else if (!models.includes(slot.model)) options = option(slot.model, `${slot.model} (tidak ada di daftar)`) + options;
    field = `<select class="cmp-model ${base} cursor-pointer" data-cmp-model>${options}</select>`;
  } else {
    field = `<input type="text" class="cmp-model-input ${base}" data-cmp-model-input placeholder="Ketik ID model atau muat daftar →" value="${escapeHtml(slot.model)}" />`;
  }
  return `<div class="flex items-center gap-2">${field}<button type="button" data-cmp-refresh title="Perbarui daftar model dari provider" class="h-8 w-8 flex items-center justify-center rounded border border-[#333333] text-[#a0a5b0] hover:text-inverse-on-surface shrink-0">${icon('refresh', 16)}</button></div>`;
}

// Konten assistant disimpan sebagai HTML yang sudah disanitasi saat diterima.
function compareHistoryHTML(model: string, history: CompareSlot['history']): string {
  return history.map(msg => msg.role === 'user'
    ? `<div class="bg-[#252728] border border-[#333333] rounded p-2 mb-2 text-body-sm font-body-sm text-inverse-on-surface"><span class="font-bold text-[#a0a5b0]">Anda:</span><div class="whitespace-pre-wrap mt-1">${escapeHtml(msg.content)}</div></div>`
    : `<div class="border border-[#333333] rounded p-2 mb-2"><span class="font-bold text-inverse-primary">${escapeHtml(model)}:</span><div class="prose prose-invert max-w-none text-body-sm mt-1">${msg.html || ''}</div></div>`).join('');
}

function comparePanelHTML(slot: CompareSlot): string {
  const historyHTML = compareHistoryHTML(slot.model, slot.history);
  return `
    <div class="flex flex-col bg-[#1a1c1c] border border-[#333333] rounded-lg overflow-hidden min-h-0 relative" data-slot="${slot.id}">
      <div class="bg-[#111111] px-3 py-2 border-b border-[#333333] flex flex-col gap-2 shrink-0">
        <div class="flex items-center gap-2">
          ${icon('robot', 16, 'text-[#a0a5b0]')}
          <select class="cmp-provider flex-1 bg-[#111111] border border-[#333333] rounded h-8 py-1 px-2 font-body-sm text-inverse-on-surface cursor-pointer outline-none" data-cmp-provider>
            ${compareProviderOptions(slot.provider)}
          </select>
          <button class="cmp-close text-outline hover:text-inverse-on-surface transition-colors p-1" title="Hapus panel" data-cmp-close>
            ${icon('close', 16)}
          </button>
        </div>
        <div data-cmp-model-wrap>${compareModelFieldHTML(slot)}</div>
        <div class="flex items-center justify-between gap-2">
          <span class="cmp-status min-w-0 flex items-center gap-1.5 text-body-sm font-body-sm text-[#a0a5b0]" data-cmp-status data-state="${slot.statusState}">
            ${compareStatusHTML(slot.statusState, slot.statusLabel)}
          </span>
        </div>
      </div>
      <div class="flex-1 p-3 overflow-y-auto custom-scrollbar text-body-md font-body-md text-inverse-on-surface bg-[#1a1c1c] min-h-24">
        <div data-cmp-history>${historyHTML}</div>
        <div data-cmp-live class="prose prose-invert max-w-none text-body-sm">${slot.liveText ? `<div class="whitespace-pre-wrap break-words text-[#d7dade]">${escapeHtml(slot.liveText)}</div>` : ''}</div>
      </div>
      <div class="bg-[#111111] px-3 py-2 border-t border-[#333333] shrink-0 flex justify-between items-center font-code-md text-code-md text-[#a0a5b0]">
        <div class="flex gap-3">
          <span class="flex items-center gap-1" title="Time To First Token" data-cmp-ttft>${icon('bolt', 14, 'text-[#a0a5b0]')}—</span>
          <span class="flex items-center gap-1" title="Tokens per second" data-cmp-tps>${icon('gauge', 14, 'text-[#a0a5b0]')}—</span>
        </div>
        <span class="flex items-center gap-1" title="Estimasi biaya" data-cmp-cost>${icon('coins', 14, 'text-[#a0a5b0]')}—</span>
      </div>
    </div>`;
}

// Status dibedakan lewat bentuk ikon, tidak hanya warna.
function compareStatusHTML(state: string, label: string): string {
  const [name, color] = ({
    streaming: ['spinner', '#a3c9ff'],
    done: ['success', '#3cc23c'],
    error: ['warning', '#ffb689'],
  } as Record<string, string[]>)[state] || ['idle', '#a0a5b0'];
  return `<span class="flex" style="color:${color}">${icon(name, 14, state === 'streaming' ? 'icon-spin' : '')}</span><span class="min-w-0 break-words">${escapeHtml(label)}</span>`;
}

function compareSetStatus(slotID: string, state: 'idle' | 'streaming' | 'done' | 'error', label: string): void {
  // Simpan dulu di model agar state bertahan lintas render ulang grid,
  // lalu cerminkan ke DOM bila panelnya ada.
  const slot = compareSlots.find(s => s.id === slotID);
  if (slot) {
    slot.statusState = state;
    slot.statusLabel = label;
  }
  const el = compareGrid?.querySelector(`[data-slot="${slotID}"] [data-cmp-status]`) as HTMLElement | null;
  if (!el) return;
  el.dataset.state = state;
  el.innerHTML = compareStatusHTML(state, label);
}

function compareSetMetric(slotID: string, key: 'ttft' | 'tps' | 'cost', value: string): void {
  const el = compareGrid?.querySelector(`[data-slot="${slotID}"] [data-cmp-${key}]`) as HTMLElement | null;
  if (!el) return;
  const icons: Record<string, string> = { ttft: 'bolt', tps: 'gauge', cost: 'coins' };
  el.innerHTML = `${icon(icons[key], 14, 'text-[#a0a5b0]')}${escapeHtml(value)}`;
}

// --- Render markdown Compare dengan pemisahan blok kode ---

// extractHtmlDocument mencari dokumen HTML mentah (<!DOCTYPE html> ... </html>)
// di dalam sebuah segmen teks. LLM kadang mengirim kode tanpa fenced block,
// sehingga tanpa deteksi ini kode dirender sebagai HTML rusak, bukan kode.
function extractHtmlDocument(part: string): { text: string, doc: string, rest: string } | null {
  const idx = part.search(/<!DOCTYPE\s+html/i);
  if (idx === -1) return null;
  const endTag = part.indexOf('</html>', idx);
  const docEnd = endTag === -1 ? part.length : endTag + '</html>'.length;
  return { text: part.slice(0, idx), doc: part.slice(idx, docEnd).trim(), rest: part.slice(docEnd) };
}

// renderCodeBlock membungkus kode dalam kartu <pre> dengan label bahasa dan
// tombol Copy agar mudah disalin terpisah dari teks biasa.
function renderCodeBlock(code: string, lang: string): string {
  const label = escapeHtml(lang || 'code');
  return `<div class="cmp-code-block my-2 rounded border border-[#333333] bg-[#111111] overflow-hidden">
    <div class="flex items-center justify-between px-3 py-1.5 bg-[#1a1c1c] border-b border-[#333333]">
      <span class="font-code-md text-code-md text-[#a0a5b0]">${label}</span>
      <button type="button" class="flex items-center gap-1 text-[#a0a5b0] hover:text-inverse-on-surface font-label-md text-label-md transition-colors" data-copy-code>
        ${icon('copy', 14)}<span class="cmp-copy-label">Copy</span>
      </button>
    </div>
    <pre class="p-3 overflow-x-auto m-0"><code class="cmp-code-body whitespace-pre font-code-md text-code-md text-[#a7f3d0]">${escapeHtml(code)}</code></pre>
  </div>`;
}

// renderCompareMarkdown memecah respons menjadi teks biasa (markdown) dan
// blok kode (fenced ``` maupun dokumen HTML mentah). Blok kode ditampilkan
// dalam kartu tersendiri lengkap dengan tombol Copy, seperti chat UI umum.
async function renderCompareMarkdown(raw: string): Promise<string> {
  const fence = /```([a-zA-Z0-9_+\-]*)[ \t]*\n?([\s\S]*?)```/g;
  const segments: Array<{ type: 'text' | 'code', body: string, lang?: string }> = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = fence.exec(raw)) !== null) {
    const before = raw.slice(last, m.index);
    if (before.trim()) segments.push({ type: 'text', body: before });
    segments.push({ type: 'code', body: m[2].replace(/\n$/, ''), lang: m[1] || 'code' });
    last = fence.lastIndex;
  }
  const tail = raw.slice(last);
  if (tail.trim()) segments.push({ type: 'text', body: tail });

  const out: string[] = [];
  for (const seg of segments) {
    if (seg.type === 'code') {
      out.push(renderCodeBlock(seg.body, seg.lang || 'code'));
      continue;
    }
    // Segmen teks: pisahkan dokumen HTML mentah bila ada.
    let rest = seg.body;
    for (;;) {
      const found = extractHtmlDocument(rest);
      if (!found) break;
      if (found.text.trim()) out.push(DOMPurify.sanitize(await marked.parse(found.text)));
      out.push(renderCodeBlock(found.doc, 'html'));
      rest = found.rest;
    }
    if (rest.trim()) out.push(DOMPurify.sanitize(await marked.parse(rest)));
  }
  return out.join('');
}

function compareAppendText(slotID: string, text: string): void {
  const slot = compareSlots.find(s => s.id === slotID);
  if (!slot) return;
  // Akumulasi teks di model: aman walau elemen live dibangun ulang
  // karena pengguna berpindah halaman di tengah stream.
  slot.liveText += text;
  const live = compareGrid?.querySelector(`[data-slot="${slotID}"] [data-cmp-live]`) as HTMLElement | null;
  if (!live) return;
  // Throttle render via requestAnimationFrame: hindari re-render markdown penuh
  // pada setiap potongan token sekaligus menjaga urutan (buffer di-render dari
  // nilai akumulasi terbaru, bukan hasil async per-chunk).
  if ((live as any).__cmpRAF) return;
  (live as any).__cmpRAF = true;
  requestAnimationFrame(() => {
    (live as any).__cmpRAF = false;
    void (async () => {
      const html = await renderCompareMarkdown(slot.liveText);
      if (live.isConnected) live.innerHTML = html;
    })();
  });
}

function compareResetLive(slotID: string): void {
  const slot = compareSlots.find(s => s.id === slotID);
  if (slot) { slot.liveText = ''; }
  const live = compareGrid?.querySelector(`[data-slot="${slotID}"] [data-cmp-live]`) as HTMLElement | null;
  if (live) live.innerHTML = '';
  compareSetMetric(slotID, 'ttft', '—');
  compareSetMetric(slotID, 'tps', '—');
  compareSetMetric(slotID, 'cost', '—');
  compareSetStatus(slotID, 'idle', 'Idle');
}

// compareCommitTurn menyimpan satu giliran yang berhasil (prompt + balasan) dan
// menyisipkannya ke panel tanpa me-render ulang seluruh grid.
function compareCommitTurn(slot: CompareSlot, prompt: string, answer: string, html: string): void {
  const turn = [{ role: 'user', content: prompt }, { role: 'assistant', content: answer, html }];
  slot.history.push(...turn);
  slot.liveText = '';
  const panel = compareGrid?.querySelector(`[data-slot="${slot.id}"]`);
  panel?.querySelector('[data-cmp-history]')?.insertAdjacentHTML('beforeend', compareHistoryHTML(slot.model, turn));
  const live = panel?.querySelector('[data-cmp-live]');
  if (live) live.innerHTML = '';
}

// compareStopSlot melepas panel dari stream-nya dan membatalkan request-nya.
function compareStopSlot(slot: CompareSlot): void {
  const runID = slot.runID;
  if (!runID) return;
  slot.runID = '';
  void api.cancelCompareStream(runID).catch(e => console.warn('[Compare] gagal membatalkan', e));
}

function compareRenderGrid(): void {
  if (!compareGrid) return;
  if (compareSlots.length === 0) {
    compareGrid.innerHTML = '<div class="col-span-full flex items-center justify-center text-[#a0a5b0] italic py-16">Add models to begin comparing responses.</div>';
    return;
  }
  compareGrid.innerHTML = compareSlots.map(comparePanelHTML).join('');
}

function compareBindPanelEvents(): void {
  // Delegation di compareGrid
  compareGrid?.addEventListener('click', (e) => {
    const copyBtn = (e.target as HTMLElement).closest('[data-copy-code]') as HTMLElement | null;
    if (copyBtn) {
      const codeEl = copyBtn.closest('.cmp-code-block')?.querySelector('.cmp-code-body');
      const text = codeEl ? (codeEl.textContent || '') : '';
      const label = copyBtn.querySelector('.cmp-copy-label');
      const done = () => {
        if (!label) return;
        const mark = copyBtn.querySelector('.icon');
        label.textContent = 'Tersalin';
        if (mark) mark.outerHTML = icon('check', 14);
        setTimeout(() => {
          label.textContent = 'Copy';
          const now = copyBtn.querySelector('.icon');
          if (now) now.outerHTML = icon('copy', 14);
        }, 1500);
      };
      const fail = () => { if (label) label.textContent = 'Gagal'; };
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fail);
      } else {
        // Fallback untuk konteks tanpa Clipboard API.
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          done();
        } catch { fail(); }
      }
      return;
    }
    const refreshBtn = (e.target as HTMLElement).closest('[data-cmp-refresh]') as HTMLButtonElement | null;
    if (refreshBtn) {
      const id = (refreshBtn.closest('[data-slot]') as HTMLElement | null)?.dataset.slot;
      const slot = compareSlots.find(s => s.id === id);
      if (slot?.provider) void withBusy(refreshBtn, () => refreshModels(slot.provider, true));
      return;
    }
    const closeBtn = (e.target as HTMLElement).closest('[data-cmp-close]') as HTMLElement | null;
    if (closeBtn) {
      const panel = closeBtn.closest('[data-slot]') as HTMLElement | null;
      if (panel) {
        const closing = compareSlots.find(s => s.id === panel.dataset.slot);
        if (closing) compareStopSlot(closing);
        compareSlots = compareSlots.filter(s => s !== closing);
        compareRenderGrid();
      }
    }
  });
  compareGrid?.addEventListener('change', (e) => {
    const target = e.target as HTMLElement;
    const panel = target.closest('[data-slot]') as HTMLElement | null;
    if (!panel) return;
    const slotID = panel.dataset.slot!;
    const slot = compareSlots.find(s => s.id === slotID);
    if (!slot) return;
    if (target.classList.contains('cmp-provider')) {
      slot.provider = (target as HTMLSelectElement).value;
      slot.model = defaultModel(slot.provider);
      // refresh model field (select atau input) sesuai ketersediaan daftar model.
      const wrap = panel.querySelector('[data-cmp-model-wrap]') as HTMLElement | null;
      if (wrap) wrap.innerHTML = compareModelFieldHTML(slot);
    } else if (target.classList.contains('cmp-model')) {
      slot.model = (target as HTMLSelectElement).value;
    }
    // Ganti model → riwayat tidak relevan lagi; mulai percakapan baru.
    compareStopSlot(slot);
    slot.history = [];
    const historyEl = panel.querySelector('[data-cmp-history]');
    if (historyEl) historyEl.innerHTML = '';
    compareResetLive(slotID);
  });
  // Tangani input ketik model manual (provider tanpa daftar model).
  compareGrid?.addEventListener('input', (e) => {
    const target = e.target as HTMLElement;
    if (!target.classList.contains('cmp-model-input')) return;
    const panel = target.closest('[data-slot]') as HTMLElement | null;
    if (!panel) return;
    const slot = compareSlots.find(s => s.id === panel.dataset.slot);
    if (slot) slot.model = (target as HTMLInputElement).value.trim();
  });
}

// add event once
compareBindPanelEvents();

function compareAddSlot(): void {
  compareSeq++;
  compareSlots.push({ id: 'cmp' + compareSeq, provider: 'openai', model: defaultModel('openai'), isProcessing: false, history: [], liveText: '', statusState: 'idle', statusLabel: 'Idle', runID: '' });
  compareRenderGrid();
}

compareAddModelBtn?.addEventListener('click', () => compareAddSlot());

// Tombol yang sama menjadi "Stop" selama proses berjalan.
let compareStopRequested = false;
function compareStopAll(): void {
  if (!compareRunning) return;
  compareStopRequested = true;
  compareSlots.filter(s => s.runID).forEach(slot => {
    compareStopSlot(slot);
    compareSetStatus(slot.id, 'error', 'Dibatalkan');
  });
}
compareRunAllBtn?.addEventListener('click', () => { if (compareRunning) compareStopAll(); else void compareRunAll(); });

// looksTruncated mendeteksi respons yang kemungkinan terpotong di tengah:
// jumlah fenced block ganjil (blok kode tidak ditutup) atau dokumen HTML
// tanpa penutup </html>.
function looksTruncated(text: string): boolean {
  const fences = (text.match(/```/g) || []).length;
  if (fences % 2 !== 0) return true;
  if (/<html[\s>]/i.test(text) && !/<\/html>/i.test(text)) return true;
  return false;
}

let compareRunSeq = 0;

async function compareRunAll(): Promise<void> {
  if (compareRunning) return;
  if (compareSlots.length === 0) {
    await uiAlert('Compare', 'Tambahkan minimal satu model terlebih dahulu.');
    return;
  }
  const prompt = (comparePromptEl?.value || '').trim();
  if (!prompt) {
    await uiAlert('Compare', 'Prompt wajib diisi.');
    return;
  }

  const systemPromptEl = document.getElementById('compare-system-prompt') as HTMLTextAreaElement | null;
  const systemPrompt = systemPromptEl ? systemPromptEl.value.trim() : '';
  const temp = 0.7;
  const maxTokensInput = document.getElementById('compare-max-tokens') as HTMLInputElement | null;
  let maxTokens = maxTokensInput ? parseInt(maxTokensInput.value, 10) : NaN;
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) maxTokens = 4096;
  const topP = 1;
  const toolsJSON = '';
  const stopSequences = '';

  const ready = compareSlots.filter(s => s.model && compareUrlFor(s.provider));
  if (ready.length === 0) {
    await uiAlert('Compare', 'Pilih provider dan model minimal pada satu panel. Tombol refresh di samping model mengambil daftar terbaru dari provider.');
    return;
  }
  // Setiap provider bawaan memakai key-nya sendiri; minta bila belum ada.
  for (const provider of new Set(ready.map(s => s.provider))) {
    if (!isBuiltin(provider) || resolveToken(provider)) continue;
    if (!(await askProviderKey(provider))) return;
    autoRefreshModels(provider);
  }

  // Satu konfirmasi per server untuk URL yang tidak memakai HTTPS.
  const servers = new Map(ready.map(s => compareUrlFor(s.provider)).map(u => {
    try { return [new URL(u).origin, u] as const; } catch { return [u, u] as const; }
  }));
  for (const url of servers.values()) {
    if (!(await confirmInsecureUrl(url))) return;
  }
  if (compareRunning) return;

  // Kosongkan kotak prompt agar giliran berikutnya dimulai bersih.
  if (comparePromptEl) comparePromptEl.value = '';

  // Inisialisasi status tiap slot
  compareSlots.forEach(s => { s.isProcessing = false; compareResetLive(s.id); });
  compareRunning = true;
  compareStopRequested = false;
  let anySuccess = false;
  if (compareRunAllBtn) {
    compareRunAllBtn.innerHTML = `${icon('stop', 18)} Stop`;
  }

  try {
    // Sequential: proses satu per satu sampai selesai/error baru lanjut.
    for (const slot of compareSlots.slice()) {
      if (compareStopRequested) break;
      if (!compareSlots.includes(slot)) continue; // panel ditutup saat menunggu giliran
      const { provider, model } = slot;
      const url = compareUrlFor(provider);
      const token = resolveToken(provider);

      if (!url || !model) {
        compareSetStatus(slot.id, 'error', 'URL/Model kosong');
        continue;
      }

      slot.isProcessing = true;
      compareResetLive(slot.id);
      compareSetStatus(slot.id, 'streaming', 'Streaming...');
      const start = performance.now();
      let firstChunkAt = 0;
      const runID = `${slot.id}-${Date.now()}-${++compareRunSeq}`;
      slot.runID = runID;
      const active = () => slot.runID === runID;
      // Prompt baru masuk riwayat setelah berhasil dijawab (compareCommitTurn),
      // agar giliran gagal tidak menumpuk pesan user tanpa balasan.
      const messagesJSON = JSON.stringify([
        ...slot.history.map(({ role, content }) => ({ role, content })),
        { role: 'user', content: prompt },
      ]);

      let settle: Promise<void> = Promise.resolve();
      await api.compareStream(
        {
          panelID: runID,
          provider,
          url,
          token,
          model,
          systemPrompt,
          messagesJSON,
          temp,
          maxTokens,
          topP,
          toolsJSON,
          stopSequences,
        },
        (chunk) => {
          if (!active()) return;
          if (firstChunkAt === 0) firstChunkAt = performance.now();
          compareAppendText(slot.id, chunk);
        },
        (final) => {
          settle = (async () => {
            if (!active()) return;
            const endMs = performance.now();
            const outTok = final.completion_tokens || 0;
            // Kecepatan keluaran dihitung sejak token pertama; bila respons datang
            // sekaligus, pakai durasi penuh.
            const sinceFirst = firstChunkAt > 0 ? (endMs - firstChunkAt) / 1000 : 0;
            const genDur = sinceFirst > 0.05 ? sinceFirst : (endMs - start) / 1000;
            const cost = estimateCost(modelPrice(provider, model), final.prompt_tokens || 0, outTok);
            compareSetMetric(slot.id, 'ttft', firstChunkAt > 0 ? ((firstChunkAt - start) / 1000).toFixed(2) + 's' : '—');
            compareSetMetric(slot.id, 'tps', outTok > 0 && genDur > 0 ? (outTok / genDur).toFixed(1) + ' t/s' : '—');
            compareSetMetric(slot.id, 'cost', cost === null ? '—' : '$' + cost.toFixed(4));

            if (final.error) {
              compareSetStatus(slot.id, 'error', final.error);
              return;
            }
            const raw = (slot.liveText || '').trim();
            if (raw) {
              const html = await renderCompareMarkdown(raw);
              if (!active()) return;
              compareCommitTurn(slot, prompt, raw, html);
              anySuccess = true;
            }
            // Bedakan selesai-utuh vs terpotong: provider yang memotong output
            // (finish_reason=length) atau respons tak utuh tetap harus jelas.
            const suffix = final.notes?.length ? ' · ' + final.notes.join('; ') : '';
            if (final.finish_reason === 'length') {
              compareSetStatus(slot.id, 'error', 'Terpotong: batas output model tercapai (naikkan Max Tokens)' + suffix);
            } else if (raw && looksTruncated(raw)) {
              compareSetStatus(slot.id, 'error', 'Kemungkinan terpotong: respons tidak utuh' + suffix);
            } else if (!raw) {
              compareSetStatus(slot.id, 'error', 'Selesai tanpa teks jawaban (lihat HTTP Logs)' + suffix);
            } else {
              compareSetStatus(slot.id, 'done', 'Completed' + suffix);
            }
          })();
        },
      );
      await settle;
      if (active()) slot.runID = '';
      slot.isProcessing = false;
    }
  } catch (err) {
    await uiAlert('Compare', 'Error: ' + String(err));
  } finally {
    compareRunning = false;
    compareSlots.forEach(s => { s.isProcessing = false; s.runID = ''; });
    // Tidak ada yang berhasil: kembalikan prompt agar tidak perlu diketik ulang.
    if (!anySuccess && comparePromptEl && !comparePromptEl.value) comparePromptEl.value = prompt;
    if (compareRunAllBtn) {
      compareRunAllBtn.innerHTML = `${icon('play', 18)} Run All`;
    }
  }
}

// Inisialisasi compare dengan 2 slot default (contoh OpenAI + Anthropic)
compareAddSlot();
compareSlots.push({ ...compareSlots[0], id: 'cmp' + (++compareSeq), provider: 'anthropic', model: defaultModel('anthropic'), history: [] });
compareRenderGrid();

// Tambah handler tombol Clear & event delegation untuk close/change sudah ada di atas.
const compareClearBtn = document.getElementById('compare-clear') as HTMLButtonElement;
compareClearBtn?.addEventListener('click', () => {
  compareStopAll();
  compareSlots.forEach(s => { s.history = []; s.liveText = ''; s.statusState = 'idle'; s.statusLabel = 'Idle'; });
  compareRenderGrid();
});

// --- Persistensi pengaturan Compare (system prompt & max tokens) ---
// Disimpan di localStorage agar tidak hilang saat aplikasi ditutup.
const CMP_SETTINGS_KEY = 'llmtester_compare_settings';

function loadCompareSettings(): void {
  try {
    const raw = localStorage.getItem(CMP_SETTINGS_KEY);
    if (!raw) return;
    const s = JSON.parse(raw) as { systemPrompt?: string; maxTokens?: number };
    const sp = document.getElementById('compare-system-prompt') as HTMLTextAreaElement | null;
    const mt = document.getElementById('compare-max-tokens') as HTMLInputElement | null;
    if (sp && typeof s.systemPrompt === 'string') sp.value = s.systemPrompt;
    if (mt && typeof s.maxTokens === 'number' && s.maxTokens > 0) mt.value = String(s.maxTokens);
  } catch { /* pengaturan korup: abaikan, pakai default */ }
}

function saveCompareSettings(): void {
  try {
    const sp = document.getElementById('compare-system-prompt') as HTMLTextAreaElement | null;
    const mt = document.getElementById('compare-max-tokens') as HTMLInputElement | null;
    const maxTokens = mt ? parseInt(mt.value, 10) : NaN;
    localStorage.setItem(CMP_SETTINGS_KEY, JSON.stringify({
      systemPrompt: sp ? sp.value : '',
      maxTokens: Number.isFinite(maxTokens) && maxTokens > 0 ? maxTokens : undefined,
    }));
  } catch { /* penyimpanan penuh / tidak tersedia: abaikan */ }
}

document.getElementById('compare-system-prompt')?.addEventListener('input', saveCompareSettings);
document.getElementById('compare-max-tokens')?.addEventListener('input', saveCompareSettings);
loadCompareSettings();

// ====================================================================
// Settings Page Logic
// ====================================================================

const SETTINGS_KEY = 'llmtester_settings';

function loadSettingsFromStorage() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  } catch { return {}; }
}

// --- Default Parameters ---
function loadDefaultParams(): void {
  const s = loadSettingsFromStorage();
  const tempEl = document.getElementById('stg-temp') as HTMLInputElement | null;
  const maxEl = document.getElementById('stg-max-tokens') as HTMLInputElement | null;
  const topPEl = document.getElementById('stg-top-p') as HTMLInputElement | null;
  const stopEl = document.getElementById('stg-stop') as HTMLInputElement | null;
  const spEl = document.getElementById('stg-system-prompt') as HTMLTextAreaElement | null;
  if (tempEl && s.temperature !== undefined) tempEl.value = String(s.temperature);
  if (maxEl && s.maxTokens !== undefined) maxEl.value = String(s.maxTokens);
  if (topPEl && s.topP !== undefined) topPEl.value = String(s.topP);
  if (stopEl && s.stopSequences !== undefined) stopEl.value = s.stopSequences;
  if (spEl && s.systemPrompt !== undefined) spEl.value = s.systemPrompt;
}

function applyDefaultParamsToTester(): void {
  const s = loadSettingsFromStorage();
  if (s.temperature !== undefined) { tempEl.value = String(s.temperature); tempVal.innerText = String(s.temperature); }
  if (s.maxTokens !== undefined) { maxTokensEl.value = String(s.maxTokens); }
  if (s.topP !== undefined) { topPEl.value = String(s.topP); topPVal.innerText = String(s.topP); }
  if (s.stopSequences !== undefined && stopSequencesEl) { stopSequencesEl.value = s.stopSequences; }
  if (s.systemPrompt !== undefined) { setSystemPrompt(s.systemPrompt); }
}

document.getElementById('stg-save-defaults')?.addEventListener('click', async () => {
  const btn = document.getElementById('stg-save-defaults') as HTMLButtonElement;
  const temp = parseFloat((document.getElementById('stg-temp') as HTMLInputElement).value);
  const max = parseInt((document.getElementById('stg-max-tokens') as HTMLInputElement).value, 10);
  const topP = parseFloat((document.getElementById('stg-top-p') as HTMLInputElement).value);
  const stop = (document.getElementById('stg-stop') as HTMLInputElement).value;
  const sp = (document.getElementById('stg-system-prompt') as HTMLTextAreaElement).value;

  const data = { temperature: temp, maxTokens: max, topP, stopSequences: stop, systemPrompt: sp };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(data));

  btn.disabled = true;
  const idle = btn.innerHTML;
  setButton(btn, 'success', 'Tersimpan');
  applyDefaultParamsToTester();
  await new Promise(r => setTimeout(r, 1200));
  btn.innerHTML = idle;
  btn.disabled = false;
});

// Apply default params to tester page on startup.
applyDefaultParamsToTester();
updateHeaderProvider();
updateHeaderStatus('ready');

// --- Export ---
document.getElementById('stg-export')?.addEventListener('click', async () => {
  try {
    const secretsEl = document.getElementById('stg-export-secrets') as HTMLInputElement | null;
    const backup = buildBackup({
      version: __APP_VERSION__,
      providers: await api.getProviders(),
      presets: presetListFrom(await api.loadPresets()),
      settings: loadSettingsFromStorage(),
      compareSettings: JSON.parse(localStorage.getItem(CMP_SETTINGS_KEY) || 'null'),
      includeSecrets: !!secretsEl?.checked,
    });
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `llm-tester-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    // Lebih baik gagal daripada menghasilkan backup yang diam-diam tidak lengkap.
    await uiAlert('Export Data', 'Gagal export: ' + String(err));
  }
});

// --- Import ---
document.getElementById('stg-import')?.addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const data = parseBackup(await file.text());
    let failed = data.skipped;

    const existing = (await api.getProviders()) || [];
    let providerCount = 0;
    for (const p of data.providers) {
      const merged = keepExistingHeaders(p, existing.find((x: any) => x.id === p.id));
      try {
        if (await api.saveProvider(merged)) providerCount++; else failed++;
      } catch { failed++; }
    }

    let presetCount = 0;
    for (const p of data.presets) {
      try {
        const res = await api.savePreset(p.name, p.provider, p.url, p.model, p.system_prompt, p.temperature, p.max_tokens, p.top_p, p.stop_sequences, p.tools_json);
        if (res?.success) presetCount++; else failed++;
      } catch { failed++; }
    }

    if (data.settings) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(data.settings));
      loadDefaultParams();
      applyDefaultParamsToTester();
    }
    if (data.compareSettings) {
      localStorage.setItem(CMP_SETTINGS_KEY, JSON.stringify(data.compareSettings));
      loadCompareSettings();
    }
    await loadProviders();
    await populatePresets();
    await uiAlert('Import Data', `Import selesai. ${providerCount} provider, ${presetCount} preset dipulihkan.${failed ? ` ${failed} entri gagal.` : ''}`);
  } catch (err) {
    await uiAlert('Import Data', 'Gagal import: ' + String(err));
  } finally {
    input.value = ''; // agar file yang sama bisa dipilih lagi
  }
});

// --- Data Management ---
document.getElementById('stg-clear-history')?.addEventListener('click', async () => {
  const btn = document.getElementById('stg-clear-history') as HTMLButtonElement;
  btn.disabled = true;
  const idle = btn.innerHTML;
  setButton(btn, 'spinner', 'Menghapus...');
  try {
    await api.clearHistory();
    setButton(btn, 'success', 'Terhapus');
    await new Promise(r => setTimeout(r, 1200));
  } finally {
    btn.innerHTML = idle;
    btn.disabled = false;
  }
});

document.getElementById('stg-clear-logs')?.addEventListener('click', async () => {
  const btn = document.getElementById('stg-clear-logs') as HTMLButtonElement;
  btn.disabled = true;
  const idle = btn.innerHTML;
  setButton(btn, 'spinner', 'Menghapus...');
  try {
    await api.clearHttpLogs();
    setButton(btn, 'success', 'Terhapus');
    await new Promise(r => setTimeout(r, 1200));
  } finally {
    btn.innerHTML = idle;
    btn.disabled = false;
  }
});

document.getElementById('stg-clear-all')?.addEventListener('click', async () => {
  if (!(await uiConfirm('Hapus Semua Data', 'Tindakan ini tidak dapat dibatalkan. Hapus SEMUA data (history, logs, providers, presets, settings, dan API key tersimpan)?', 'Hapus Semua'))) return;
  const btn = document.getElementById('stg-clear-all') as HTMLButtonElement;
  btn.disabled = true;
  const idle = btn.innerHTML;
  setButton(btn, 'spinner', 'Menghapus...');
  try {
    // Setiap langkah berdiri sendiri: satu kegagalan tidak boleh menghentikan
    // penghapusan data lain, dan harus dilaporkan ke pengguna.
    const failures: string[] = [];
    const step = async (label: string, run: () => Promise<boolean>) => {
      try {
        if (!(await run())) failures.push(label);
      } catch (err) { failures.push(`${label} (${String(err)})`); }
    };
    await step('history', () => api.clearHistory());
    await step('logs', () => api.clearHttpLogs());
    await step('providers', async () => {
      let ok = true;
      for (const p of (await api.getProviders()) || []) ok = (await api.deleteProvider(p.id)) && ok;
      return ok;
    });
    await step('presets', async () => {
      let ok = true;
      for (const p of presetListFrom(await api.loadPresets())) ok = !!(await api.deletePreset(p.name))?.success && ok;
      return ok;
    });
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(CMP_SETTINGS_KEY);
    // API key peninggalan versi lama yang masih dibaca oleh Tester.
    Object.keys(localStorage).filter(k => k.startsWith('apikey_') || k.startsWith(MODEL_CACHE_PREFIX)).forEach(k => localStorage.removeItem(k));

    if (failures.length) {
      await uiAlert('Hapus Semua Data', 'Sebagian data gagal dihapus: ' + failures.join(', '));
    } else {
      setButton(btn, 'success', 'Terhapus');
      await new Promise(r => setTimeout(r, 1500));
    }
    // Muat ulang agar nilai lama di form dan memori tidak tersimpan kembali.
    location.reload();
  } finally {
    btn.innerHTML = idle;
    btn.disabled = false;
  }
});
