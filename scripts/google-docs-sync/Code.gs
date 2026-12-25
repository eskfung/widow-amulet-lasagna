const DOC_TYPE = 'application/vnd.google-apps.document';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
const UPLOAD_BATCH_SIZE = 10;
// Apps Script stops a run at 6 minutes. Whatever is left gets picked up by the next one.
const MAX_RUN_MS = 4.5 * 60 * 1000;

/** Run once by hand: checks the settings, does a first sync, then schedules the rest. */
function setUp() {
  syncRecipes();
  ScriptApp.getProjectTriggers()
    .filter((trigger) => trigger.getHandlerFunction() === 'syncRecipes')
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('syncRecipes').timeBased().everyMinutes(15).create();
  console.log('Scheduled a sync every 15 minutes.');
}

function syncRecipes() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(0)) {
    console.log('Another sync is still running.');
    return;
  }

  try {
    const startedAt = Date.now();
    const docs = listDocs(getSetting('RECIPES_FOLDER_ID'));
    const { docIdsToUpload } = callSync({ action: 'manifest', docs });
    const docsToUpload = docs.filter((doc) => docIdsToUpload.includes(doc.googleDocId));

    let uploaded = 0;
    let batch = [];
    for (const doc of docsToUpload) {
      if (Date.now() - startedAt > MAX_RUN_MS) break;
      batch.push({ ...doc, markdown: exportMarkdown(doc.googleDocId) });
      if (batch.length === UPLOAD_BATCH_SIZE) {
        uploaded += callSync({ action: 'upload', docs: batch }).uploaded;
        batch = [];
      }
    }
    if (batch.length > 0) uploaded += callSync({ action: 'upload', docs: batch }).uploaded;

    console.log(`${docs.length} Docs, ${uploaded} uploaded, ${docsToUpload.length - uploaded} left`);
  } finally {
    lock.releaseLock();
  }
}

/** Lists every Doc in the folder and its subfolders. Any failed page throws, so a partial list is never synced. */
function listDocs(rootFolderId) {
  const docs = [];
  const skippedFiles = [];
  const folders = [{ id: rootFolderId, name: null }];

  while (folders.length > 0) {
    const folder = folders.shift();
    for (const file of listFolder(folder.id)) {
      if (file.mimeType === FOLDER_TYPE) {
        folders.push({ id: file.id, name: file.name });
      } else if (file.mimeType === DOC_TYPE) {
        docs.push({
          googleDocId: file.id,
          title: file.name,
          folderName: folder.name,
          modifiedAt: file.modifiedTime,
        });
      } else {
        skippedFiles.push(file.name);
      }
    }
  }

  if (skippedFiles.length > 0) console.log(`Skipped, not Google Docs: ${skippedFiles.join(', ')}`);
  return docs;
}

function listFolder(folderId) {
  const files = [];
  let pageToken;
  do {
    const page = Drive.Files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken,files(id,name,mimeType,modifiedTime)',
      pageSize: 1000,
      pageToken,
    });
    files.push(...(page.files || []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return files;
}

function exportMarkdown(docId) {
  const mimeType = encodeURIComponent('text/markdown');
  return UrlFetchApp.fetch(
    `https://www.googleapis.com/drive/v3/files/${docId}/export?mimeType=${mimeType}`,
    { headers: { Authorization: `Bearer ${ScriptApp.getOAuthToken()}` } }
  ).getContentText('UTF-8');
}

function callSync(payload) {
  const response = UrlFetchApp.fetch(getSetting('SYNC_URL'), {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-sync-secret': getSetting('SYNC_SECRET') },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() !== 200) {
    throw new Error(`Sync returned ${response.getResponseCode()}: ${response.getContentText()}`);
  }
  return JSON.parse(response.getContentText());
}

function getSetting(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error(`Add ${name} under Project Settings > Script Properties.`);
  return value;
}
