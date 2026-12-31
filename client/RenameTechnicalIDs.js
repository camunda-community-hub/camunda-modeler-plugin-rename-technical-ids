import React, { PureComponent } from 'camunda-modeler-plugin-helpers/react';
import { Fill, Overlay, Section } from 'camunda-modeler-plugin-helpers/components';
import { generate } from './RenameTechnicalIDsPlugin';

const OFFSET = { right: 0 };

export default class RenameTechnicalIDs extends PureComponent {
  constructor(props) {
    super(props);
    this.state = { activeTab: null, sheets: new Map(), open: false, changes: null, error: null };
    this.modelers = new Map();
    this.button = React.createRef();

    props.subscribe('bpmn.modeler.created', ({ tab, modeler }) => {
      const onOpen = () => {
        if (this.state.activeTab && this.state.activeTab.id === tab.id) this.open();
      };
      const onChange = () => {
        if (!this.applying && this.state.activeTab && this.state.activeTab.id === tab.id && this.state.changes) {
          this.setState({ changes: null, error: 'The diagram changed. Please generate IDs again.' });
        }
      };
      modeler.get('editorActions').register({ generateIDs: onOpen });
      modeler.on('commandStack.changed', onChange);
      modeler.on('import.done', event => {
        onChange();
        if (event.error) {
          this.setState(state => {
            const sheets = new Map(state.sheets);
            sheets.set(tab.id, 'xml');
            return { sheets };
          });
        }
      });
      modeler.on('diagram.destroy', () => {
        if (this.modelers.get(tab.id) === modeler) {
          this.modelers.delete(tab.id);
          if (this.state.activeTab && this.state.activeTab.id === tab.id) {
            this.setState({ open: false, changes: null });
          }
        }
      });
      this.modelers.set(tab.id, modeler);
      this.forceUpdate();
    });

    props.subscribe('tab.activeSheetChanged', ({ tab, activeSheet }) => {
      this.setState(state => {
        const sheets = new Map(state.sheets);
        sheets.set(tab.id, activeSheet.type);
        return state.activeTab && state.activeTab.id === tab.id
          ? { sheets, open: false, changes: null, error: null }
          : { sheets };
      });
    });

    props.subscribe('tab.closed', ({ tab }) => {
      this.setState(state => {
        if (!state.sheets.has(tab.id)) return null;
        const sheets = new Map(state.sheets);
        sheets.delete(tab.id);
        return { sheets };
      });
    });

    props.subscribe('app.activeTabChanged', ({ activeTab }) => {
      this.setState({ activeTab, open: false, changes: null, error: null });
    });
  }

  getModeler() {
    const { activeTab, sheets } = this.state;
    if (!activeTab || sheets.get(activeTab.id) === 'xml') return null;
    return this.modelers.get(activeTab.id);
  }

  open = () => {
    if (!this.getModeler()) return;
    this.setState({ open: true }, this.generate);
  };

  generate = () => {
    const modeler = this.getModeler();
    if (!modeler) return;
    try {
      const moddle = modeler.get('moddle');
      this.setState({
        changes: generate(modeler.get('elementRegistry'), moddle.ids),
        error: null
      });
    } catch (error) {
      this.setState({ changes: null, error: 'Could not generate IDs: ' + error.message });
    }
  };

  rename = () => {
    const modeler = this.getModeler();
    const { changes } = this.state;
    if (!modeler || !changes) return;
    this.applying = true;
    try {
      const modeling = modeler.get('modeling');
      changes.forEach(({ element, oldId, newId }) => {
        if (oldId !== newId) modeling.updateProperties(element, { id: newId });
      });
      this.setState({ changes: [], error: null });
    } catch (error) {
      this.setState({ changes: null, error: 'Could not rename IDs: ' + error.message + '. Please check the diagram.' });
    } finally {
      this.applying = false;
    }
  };

  render() {
    const { open, changes, error } = this.state;
    if (!this.getModeler()) return null;
    const hasChanges = changes && changes.some(({ oldId, newId }) => oldId !== newId);

    return <>
      <Fill slot="status-bar__file" group="rename-technical-ids">
        <button ref={ this.button } className={ 'btn' + (open ? ' btn--active' : '') }
          title="Rename technical IDs" onClick={ () => open ? this.setState({ open: false }) : this.open() }>
          ID Renaming
        </button>
      </Fill>
      { open && <Overlay anchor={ this.button.current } offset={ OFFSET }
        minWidth="min(360px, calc(100vw - 24px))" maxWidth="calc(100vw - 24px)"
        onClose={ () => this.setState({ open: false }) }>
        <Section>
          <Section.Header>Rename Technical IDs</Section.Header>
          <Section.Body>
            { error && <p role="alert">{ error }</p> }
            { changes && (changes.length ? <ul className="rename-technical-ids-list">
              { changes.map(({ oldId, newId }) =>
                <li key={ oldId }>
                  { oldId } {' --> '} <span className={ oldId !== newId ? 'rename-technical-ids-changed' : undefined }>{ newId }</span>
                </li>
              ) }
            </ul> : <p>No IDs to display.</p>) }
            <Section.Actions className="rename-technical-ids-actions">
              <button className="btn" onClick={ this.generate }>Generate IDs</button>
              <button className="btn btn-primary" disabled={ !hasChanges } onClick={ this.rename }>Rename IDs</button>
            </Section.Actions>
          </Section.Body>
        </Section>
      </Overlay> }
    </>;
  }
}
