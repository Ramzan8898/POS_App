import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { collection, getDocsFromServer } from 'firebase/firestore';
import { firestore } from '../../lib/firebase';
import Header from '../../components/header';
import AppIcon from '../../components/AppIcon';
import { loadCompany, saveCompanySettings } from '../../lib/company-settings';
import { useAppTheme } from '../../lib/theme';
import { urduFontStyle } from '../../lib/urdu-font';

const tabs = ['Company', 'Tax & documents', 'Sales rules', 'Backup', 'Preferences'];
const backupCollections = ['meta', 'sequences', 'users', 'auditLog', 'categories', 'units', 'products', 'productUnits', 'parties', 'accounts', 'documents', 'documentLines', 'stockMovements', 'ledger', 'payments', 'settlements', 'accountTxns', 'expenseCategories', 'expenses', 'recurringExpenses', 'dayCloses', 'stockCounts', 'stockCountLines'];
const fields = {
  Company: [['name', 'Business name'], ['industry', 'Industry'], ['email', 'Email'], ['phone', 'Phone'], ['contactPerson', 'Contact person'], ['currency', 'Currency'], ['address', 'Address', true]],
  'Tax & documents': [['taxLabel', 'Tax name'], ['taxId', 'Tax registration number'], ['invoiceTerms', 'Terms and conditions', true], ['bankDetails', 'Bank details', true], ['invoiceFooter', 'Footer message']],
  'Sales rules': [['discountLimitPct', 'Cashier discount limit (%)']]
};

export default function Settings() {
  const { colors, preference, setPreference } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('Company');
  const [original, setOriginal] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const company = await loadCompany();
      setOriginal(company);
      setDraft(company);
    } catch (e) { setError(e.message || 'Could not load settings.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const change = (key, value) => setDraft(prev => ({ ...prev, [key]: value }));
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(original);
  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const next = await saveCompanySettings(draft, original);
      setOriginal(next);
      setDraft(next);
      Alert.alert('Settings', 'Company settings saved.');
    } catch (e) { setError(e.message || 'Could not save settings.'); }
    finally { setSaving(false); }
  };
  const pickLogo = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], base64: true, quality: 0.8, allowsEditing: false
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    const type = asset.mimeType || 'image/jpeg';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(type) || !asset.base64 || asset.base64.length > 700000) {
      Alert.alert('Logo', 'Choose a PNG, JPG or WEBP image under 500 KB.');
      return;
    }
    change('logo', 'data:' + type + ';base64,' + asset.base64);
  };
  const inputStyle = { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border };
  const exportBackup = async () => {
    if (!firestore) return setError('Firebase is unavailable.');
    setSaving(true);
    setError('');
    try {
      const snapshots = await Promise.all(backupCollections.map(name =>
        getDocsFromServer(collection(firestore, 'organizations', 'default', name))
      ));
      const tables = Object.fromEntries(backupCollections.map((name, i) => [
        name, snapshots[i].docs.map(row => ({ ...row.data(), documentId: row.id }))
      ]));
      const file = FileSystem.cacheDirectory + 'wholesale-retail-backup-' + Date.now() + '.json';
      await FileSystem.writeAsStringAsync(file, JSON.stringify({ exportedAt: new Date().toISOString(), collections: tables }, null, 2));
      if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
      await Sharing.shareAsync(file, { mimeType: 'application/json' });
    } catch (e) { setError(e.message || 'Backup export failed.'); }
    finally { setSaving(false); }
  };
  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header title="Settings" showBack />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabRow}>
        {tabs.map(t => <Pressable key={t} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} style={[styles.tab, styles.sectionTab, { backgroundColor: tab === t ? colors.primarySoft : colors.surface, borderColor: tab === t ? colors.primary : colors.border }]}>
          <Text style={[styles.tabText, { color: tab === t ? colors.primary : colors.textSecondary }]}>{t}</Text>
        </Pressable>)}
      </ScrollView>
      {loading ? <ActivityIndicator color={colors.primary} /> : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
          {!!error && <Text style={{ color: colors.danger || '#DC4545' }}>{error}</Text>}
          {!draft ? <Pressable onPress={load}><Text style={{ color: colors.primary }}>Retry loading</Text></Pressable> : <>
            {(fields[tab] || []).map(([key, label, multiline]) => (
              <View key={key} style={styles.field}>
                <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>{label}</Text>
                <TextInput style={[styles.input, inputStyle, multiline && styles.multiline, urduFontStyle(draft[key], 16)]} value={String(draft[key] ?? '')}
                  onChangeText={v => change(key, key === 'currency' ? v.toUpperCase() : v)}
                  multiline={!!multiline} keyboardType={key === 'email' ? 'email-address' : key === 'discountLimitPct' ? 'decimal-pad' : 'default'}
                  autoCapitalize={key === 'email' ? 'none' : 'sentences'} />
              </View>
            ))}
            {tab === 'Company' && <>
              <View style={[styles.settingPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.panelTitle, { color: colors.text }]}>Business logo</Text>
                <View style={styles.logoRow}>
                  <View style={[styles.logoPreview, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                    {draft.logo ? <Image source={{ uri: draft.logo }} style={styles.logo} /> : <AppIcon name="storefront-outline" size={25} color={colors.textSecondary} />}
                  </View>
                  <View style={styles.logoInfo}>
                    <Text style={[styles.panelHint, { color: colors.textSecondary }]}>Shown on your store card and invoices</Text>
                    <View style={styles.logoActions}>
                      <Pressable onPress={pickLogo} style={({ pressed }) => [styles.outlineButton, { borderColor: colors.borderStrong, backgroundColor: colors.primarySoft }, pressed && styles.pressed]}>
                        <AppIcon name="image-plus" size={14} color={colors.primary} />
                        <Text style={[styles.buttonText, { color: colors.primary }]}>{draft.logo ? 'Change logo' : 'Choose logo'}</Text>
                      </Pressable>
                      {!!draft.logo && <Pressable onPress={() => change('logo', '')} style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                        <Text style={[styles.buttonText, { color: colors.danger }]}>Remove</Text>
                      </Pressable>}
                    </View>
                  </View>
                </View>
              </View>
              <View style={[styles.settingPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.panelTitle, { color: colors.text }]}>Document language</Text>
                <View style={[styles.languageSwitch, { backgroundColor: colors.surfaceAlt }]}>
                  {['en', 'ur'].map(l => <Pressable key={l} onPress={() => change('language', l)} accessibilityRole="button" accessibilityState={{ selected: draft.language === l }} style={({ pressed }) => [styles.languageOption, draft.language === l && { backgroundColor: colors.surface, borderColor: colors.goldBorder }, pressed && styles.pressed]}>
                    {draft.language === l && <AppIcon name="check" size={14} color={colors.goldText} />}
                    <Text style={[styles.buttonText, { color: draft.language === l ? colors.text : colors.textSecondary }, l === 'ur' && urduFontStyle('اردو', 12)]}>{l === 'en' ? 'English' : 'اردو'}</Text>
                  </Pressable>)}
                </View>
              </View>
            </>}
            {tab === 'Tax & documents' && <View style={styles.row}>
              <Text style={{ color: colors.text, flex: 1 }}>Prices already include tax</Text>
              <Switch value={!!draft.pricesIncludeTax} onValueChange={v => change('pricesIncludeTax', v)} />
            </View>}
            {tab === 'Sales rules' && <View style={styles.row}>
              <Text style={{ color: colors.text, flex: 1 }}>Allow negative stock</Text>
              <Switch value={!!draft.allowNegativeStock} onValueChange={v => change('allowNegativeStock', v)} />
            </View>}
            {tab === 'Backup' && <>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Business data export</Text>
              <Text style={{ color: colors.textSecondary }}>Export a JSON copy of the current workspace. Restore and scheduled backups are managed in Desktop Settings.</Text>
              <Pressable disabled={saving} onPress={exportBackup} style={[styles.tab, { backgroundColor: colors.primary }]}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>{saving ? 'Exporting…' : 'Export backup'}</Text>
              </Pressable>
            </>}
            {tab === 'Preferences' ? <>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Appearance</Text>
              <View style={styles.row}>{['system', 'light', 'dark'].map(m => <Pressable key={m} onPress={() => setPreference(m)} style={[styles.tab, { backgroundColor: preference === m ? colors.primarySoft : colors.surface }]}>
                <Text style={{ color: colors.text }}>{m}</Text>
              </Pressable>)}</View>
            </> : null}
            {dirty && <View style={[styles.saveRow, { borderTopColor: colors.border }]}>
              <Pressable onPress={() => setDraft(original)} disabled={saving} style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}><Text style={[styles.buttonText, { color: colors.textSecondary }]}>Cancel</Text></Pressable>
              <Pressable onPress={save} disabled={saving} style={({ pressed }) => [styles.saveButton, { backgroundColor: colors.primary }, pressed && styles.pressed]}>
                <Text style={[styles.buttonText, { color: colors.onPrimary }]}>{saving ? 'Saving…' : 'Save settings'}</Text>
              </Pressable>
            </View>}
          </>}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tabs: { flexGrow: 0, flexShrink: 0, height: 48 },
  tabRow: { gap: 8, paddingHorizontal: 14, alignItems: 'center' },
  tab: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  sectionTab: { minHeight: 30, justifyContent: 'center', paddingVertical: 4, borderWidth: 1, borderRadius: 15 },
  tabText: { fontSize: 12, fontWeight: '600' },
  content: { padding: 18, gap: 16 }, field: { gap: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingPanel: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  panelTitle: { fontSize: 14, fontWeight: '700' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoPreview: { width: 62, height: 62, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 46, height: 46, resizeMode: 'contain' },
  logoInfo: { flex: 1, gap: 8 },
  panelHint: { fontSize: 12, lineHeight: 17 },
  logoActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  outlineButton: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  removeButton: { paddingHorizontal: 6, paddingVertical: 8 },
  buttonText: { fontSize: 12, fontWeight: '700' },
  languageSwitch: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 3 },
  languageOption: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 9, borderWidth: 1, borderColor: 'transparent', paddingVertical: 8 },
  saveRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingTop: 12 },
  saveButton: { borderRadius: 11, paddingHorizontal: 16, paddingVertical: 10 },
  pressed: { opacity: 0.75 }
});
