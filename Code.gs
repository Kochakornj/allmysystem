const FOLDER_ID = 'ใส่_ID_FOLDER_รูปภายหลัง';

function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({ status: 'ok' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    let result;

    if (data.action === 'list') {
      result = getImageList();
    } else if (data.action === 'save') {
      result = saveImage(data.payload);
    } else {
      result = { success: false, message: 'Unknown action' };
    }

    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function saveImage(payload) {
  try {
    if (!payload || !payload.base64) {
      return { success: false, message: 'ไม่พบข้อมูลภาพ' };
    }

    let fileName = (payload.fileName || 'unnamed').toString().trim();
    if (!fileName) fileName = 'unnamed_' + new Date().getTime();
    fileName = fileName.replace(/\s+/g, '_').replace(/[\\/:*?"<>|]/g, '');
    if (fileName.length > 80) fileName = fileName.substring(0, 80);
    if (!/\.(jpg|jpeg|png)$/i.test(fileName)) fileName += '.jpg';

    const base64Data = payload.base64.replace(/^data:image\/\w+;base64,/, '');
    const contentType = payload.mimeType || 'image/jpeg';
    const bytes = Utilities.base64Decode(base64Data);
    const blob = Utilities.newBlob(bytes, contentType, fileName);

    if (blob.getBytes().length > 500 * 1024) {
      return { success: false, message: 'ไฟล์ภาพมีขนาดใหญ่เกินไป (เกิน 500KB)' };
    }

    const folder = DriveApp.getFolderById(FOLDER_ID);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    const fileId = file.getId();
    return {
      success: true,
      message: 'บันทึกภาพสำเร็จ',
      file: {
        id: fileId,
        name: fileName,
        thumbnail: 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w400',
        viewUrl: 'https://drive.google.com/file/d/' + fileId + '/view',
        createdAt: file.getDateCreated().toISOString()
      }
    };
  } catch (err) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  }
}

function getImageList() {
  try {
    const folder = DriveApp.getFolderById(FOLDER_ID);
    const files = folder.getFiles();
    const list = [];
    while (files.hasNext()) {
      const file = files.next();
      if (file.getMimeType().indexOf('image/') !== 0) continue;
      const id = file.getId();
      list.push({
        id: id,
        name: file.getName(),
        thumbnail: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w200',
        viewUrl: 'https://drive.google.com/file/d/' + id + '/view',
        createdAt: file.getDateCreated().toISOString(),
        size: file.getSize()
      });
    }
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { success: true, files: list, message: 'โหลดข้อมูลสำเร็จ' };
  } catch (err) {
    return { success: false, files: [], message: 'เกิดข้อผิดพลาด: ' + err.message };
  }
}
