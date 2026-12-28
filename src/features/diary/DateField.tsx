import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { IconButton, TextField } from '@/components/ui';
import { localDate } from './dates';

const parse = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

/** Typed YYYY-MM-DD field plus a calendar picker (native on Android, inline on iOS; typing only on web). */
export function DateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  const [iosOpen, setIosOpen] = useState(false);
  const bounds = { maximumDate: new Date(), minimumDate: new Date(1900, 0, 1) };

  const openCalendar = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: parse(value),
        mode: 'date',
        ...bounds,
        onChange: (e, date) => e.type === 'set' && date && onChange(localDate(date)),
      });
    } else {
      setIosOpen((o) => !o);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <TextField value={value} onChangeText={onChange} placeholder="YYYY-MM-DD" maxLength={10} keyboardType="numbers-and-punctuation" />
        </View>
        {Platform.OS !== 'web' ? <IconButton icon="calendar-outline" label={t('log.pickDate')} onPress={openCalendar} size={26} /> : null}
      </View>
      {iosOpen ? (
        <DateTimePicker
          value={parse(value)}
          mode="date"
          display="inline"
          {...bounds}
          onChange={(_e, date) => {
            if (date) onChange(localDate(date));
            setIosOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}
