'use strict';

module.exports = function(electronApp, menuState) {
  return [{
    label: 'Generate IDs',
    accelerator: 'CommandOrControl+G',
    enabled: function() {
      return !!menuState.bpmn;
    },
    action: function() {
      electronApp.emit('menu:action', 'generateIDs');
    }
  }];
};
