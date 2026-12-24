// 独立版附加交互：示例图纸、使用说明与自动载入（不改动核心 3d.js）。
const $ = (id) => document.getElementById(id);

const sampleBtn = $('sampleBtn');
const pdfInput = $('pdfFileInput');
const generateBtn = $('generateBtn');

async function loadSamplePlan() {
  if (!sampleBtn || !pdfInput || !generateBtn) return;
  sampleBtn.disabled = true;
  const original = sampleBtn.textContent;
  sampleBtn.textContent = '正在载入示例图纸…';
  try {
    const response = await fetch('/api/sample', { cache: 'no-store' });
    if (!response.ok) throw new Error('示例图纸不可用（HTTP ' + response.status + '）');
    const blob = await response.blob();
    const file = new File([blob], '示例方案图集.pdf', { type: 'application/pdf' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    pdfInput.files = transfer.files;
    pdfInput.dispatchEvent(new Event('change', { bubbles: true }));
    // 变更事件会同步更新 3d.js 内部的 selectedFile，再触发生成。
    generateBtn.click();
  } catch (error) {
    alert('示例图纸载入失败：' + (error?.message || error));
  } finally {
    sampleBtn.disabled = false;
    sampleBtn.textContent = original;
  }
}

sampleBtn?.addEventListener('click', loadSamplePlan);

const helpDialog = $('helpDialog');
$('helpBtn')?.addEventListener('click', (event) => {
  event.preventDefault();
  if (helpDialog && !helpDialog.open) helpDialog.showModal();
});
$('helpClose')?.addEventListener('click', () => helpDialog?.close());
helpDialog?.addEventListener('click', (event) => {
  if (event.target === helpDialog) helpDialog.close();
});

const params = new URLSearchParams(window.location.search);
if (params.get('sample') === '1') {
  window.setTimeout(loadSamplePlan, 300);
}
if (params.get('help') === '1') {
  window.setTimeout(() => helpDialog?.showModal(), 300);
}

// 后端不可用时给出清晰提示，而不是让按钮无响应。
fetch('/api/health', { cache: 'no-store' })
  .then((response) => response.ok ? response.json() : Promise.reject(new Error('HTTP ' + response.status)))
  .catch(() => {
    const badge = $('pdfBadge');
    if (badge) badge.textContent = '本地服务未连接，请重新启动 app.py';
  });
