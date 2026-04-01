function isValidPayload(data) {
  if (!data || !data.device || !Array.isArray(data.data)) {
    return false;
  }

  for (let item of data.data) {
    if (!item.tag || item.value == null) {
      return false;
    }

    if (typeof item.value !== 'number' && typeof item.value !== 'string') {
      return false;
    }
  }
  
  return true;
}

module.exports = {
  isValidPayload
};
