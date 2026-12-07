import { NativeTabs } from 'expo-router/native-tabs';
import { C } from '@/lib/theme';

export default function TabsLayout() {
  return (
    <NativeTabs backgroundColor={C.ink} indicatorColor="#3A3129" labelStyle={{ default: { color: C.mute }, selected: { color: '#FFFDF8' } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Lướt</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/luot.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="on-tap">
        <NativeTabs.Trigger.Label>Ôn tập</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/ontap.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="viet">
        <NativeTabs.Trigger.Label>Viết</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/viet.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="bang-vang">
        <NativeTabs.Trigger.Label>Bảng vàng</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/bangvang.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="toi">
        <NativeTabs.Trigger.Label>Tôi</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/toi.png')} renderingMode="template" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
