'use strict';

const removeDiacritics = require('diacritics').remove;

function technicalId(name, type) {
  name = removeDiacritics(name)
    .replace(/[^\w\s]/gi, '')
    .replace(/(?:^\w|[A-Z]|\b\w|\s+)/g, function(match, index) {
      if (+match === 0) return '';
      return index === 0 ? match.toLowerCase() : match.toUpperCase();
    });
  name = name.charAt(0).toUpperCase() + name.slice(1);
  if (!isNaN(name.charAt(0))) name = 'N' + name;

  if (type === 'bpmn:Process') {
    return name + 'Process';
  } else if (type === 'bpmn:IntermediateCatchEvent' || type === 'bpmn:IntermediateThrowEvent') {
    return name + 'Event';
  } else if ([ 'bpmn:UserTask', 'bpmn:ServiceTask', 'bpmn:ReceiveTask', 'bpmn:SendTask',
    'bpmn:ManualTask', 'bpmn:BusinessRuleTask', 'bpmn:ScriptTask' ].includes(type)) {
    return name + 'Task';
  } else if ([ 'bpmn:ExclusiveGateway', 'bpmn:ParallelGateway', 'bpmn:ComplexGateway',
    'bpmn:EventBasedGateway' ].includes(type)) {
    return name + 'Gateway';
  }
  return name + type.replace('bpmn:', '');
}

function generate(registry, ids) {
  const reserved = new Set();
  const result = [];

  registry.getAll().forEach(function(element) {
    const bo = element.businessObject;
    if (element.type === 'label' || !bo || !bo.name) return;

    const base = technicalId(bo.name, bo.$type);
    let candidate = base;
    let suffix = 0;
    while (reserved.has(candidate) ||
      (candidate !== bo.id && (registry.get(candidate) || (ids && ids.assigned(candidate))))) {
      candidate = base + (++suffix);
    }
    reserved.add(candidate);
    result.push({ element: element, oldId: bo.id, newId: candidate });
  });
  return result;
}

module.exports = { generate, technicalId };
