import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { Modal, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScopedTheme } from "uniwind";

/**
 * Modal de tarea (aportar, reportar, ver un cierre). En iOS es una hoja nativa
 * (`pageSheet`); en Android, pantalla completa borde a borde con la barra de
 * estado transparente y los márgenes seguros aplicados a mano.
 */
export function SheetModal({
  visible,
  onClose,
  onDismiss,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** iOS: cuando la hoja terminó de cerrarse. */
  onDismiss?: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const android = Platform.OS === "android";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={android ? "fullScreen" : "pageSheet"}
      onRequestClose={onClose}
      onDismiss={onDismiss}
      statusBarTranslucent={android}
      navigationBarTranslucent={android}
    >
      <ScopedTheme theme="light">
        {android && visible ? <StatusBar style="dark" /> : null}
        <View
          className="flex-1 bg-surface"
          style={android ? { paddingTop: insets.top, paddingBottom: insets.bottom } : undefined}
        >
          {children}
        </View>
      </ScopedTheme>
    </Modal>
  );
}
