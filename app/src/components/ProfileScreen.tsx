import Constants from "expo-constants";
import { Image } from "expo-image";
import { router } from "expo-router";
import { type ComponentRef, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/auth";
import { Icon, type IconName } from "@/components/Icon";
import { MyContributions } from "@/components/MyContributions";
import { Button, IconButton } from "@/components/ui/Button";
import { Chip, Notice, SegmentedControl } from "@/components/ui/parts";
import { CONTINUOUS } from "@/components/ui/Surface";
import { T } from "@/components/ui/type";
import { hapticTap } from "@/haptics";

type AuthMode = "login" | "register";
type TextInputRef = ComponentRef<typeof TextInput>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const BENEFITS: { icon: IconName; text: string }[] = [
  { icon: "edit-note", text: "Aporta horarios, servicios y consejos de los espacios" },
  { icon: "block", text: "Reporta vías cerradas para que las rutas las eviten" },
  { icon: "check-circle-outline", text: "Sigue la revisión de todo lo que envías" },
];

function Avatar({ uri, name, size }: { uri: string | null; name: string | null; size: number }) {
  if (uri) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        contentFit="cover"
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        transition={150}
      />
    );
  }
  const letters = name
    ? name
        .trim()
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : "";
  return (
    <View className="items-center justify-center rounded-full bg-fill" style={{ width: size, height: size }}>
      {letters ? (
        <Text className="font-bold text-ink" style={{ fontSize: Math.round(size * 0.36) }}>
          {letters}
        </Text>
      ) : (
        <Icon name="person" size={Math.round(size * 0.45)} colorClassName="accent-muted" />
      )}
    </View>
  );
}

/** Grupo de filas al estilo de Ajustes: tarjeta gris con separadores finos. */
function Group({ title, children, footer }: { title?: string; children: ReactNode; footer?: string }) {
  return (
    <View className="mt-7">
      {title ? <Text className={`${T.subStrong} mb-2 px-1 text-muted`}>{title}</Text> : null}
      <View className="overflow-hidden bg-grouped" style={{ borderRadius: 20, ...CONTINUOUS }}>
        {children}
      </View>
      {footer ? <Text className={`${T.caption} mt-2 px-1 text-muted`}>{footer}</Text> : null}
    </View>
  );
}

function InfoRow({ label, value, divider = false }: { label: string; value: string; divider?: boolean }) {
  return (
    <View className={`mx-4 flex-row items-center py-3.5 ${divider ? "border-t border-hairline" : ""}`}>
      <Text className={`${T.body} flex-1 text-ink`}>{label}</Text>
      <Text className={`${T.body} text-muted`}>{value}</Text>
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  secure,
  autoComplete,
  textContentType,
  editable = true,
  returnKeyType,
  onSubmitEditing,
  inputRef,
  error,
  hint,
  fieldKey,
  onFieldFocus,
  onFieldLayout,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  keyboardType?: "email-address" | "default";
  secure?: boolean;
  autoComplete?: "email" | "password" | "name" | "off";
  textContentType?: "emailAddress" | "password" | "name" | "none";
  editable?: boolean;
  returnKeyType?: "next" | "go" | "done";
  onSubmitEditing?: () => void;
  inputRef?: React.Ref<TextInputRef>;
  /** Mensaje de error (se muestra tras salir del campo). */
  error?: string | null;
  hint?: string;
  /** Clave del campo: el formulario lo desplaza por encima del teclado. */
  fieldKey?: string;
  onFieldFocus?: (key: string) => void;
  onFieldLayout?: (key: string, y: number) => void;
}) {
  const [hidden, setHidden] = useState(Boolean(secure));
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const showError = Boolean(error && touched && !focused);

  return (
    <View
      className="mb-4"
      onLayout={(event: LayoutChangeEvent) => {
        if (fieldKey) onFieldLayout?.(fieldKey, event.nativeEvent.layout.y);
      }}
    >
      <Text className={`${T.subStrong} mb-1.5 px-1 text-ink-2`}>{label}</Text>
      <View
        className={`h-[52px] flex-row items-center border-[1.5px] px-4 ${
          showError ? "border-brand-ink bg-surface" : focused ? "border-faint bg-surface" : "border-transparent bg-grouped"
        }`}
        style={{ borderRadius: 16, ...CONTINUOUS }}
      >
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColorClassName="accent-faint"
          selectionColorClassName="accent-brand"
          cursorColorClassName="accent-brand"
          className="min-w-0 flex-1 font-sans text-[16px] text-ink"
          style={{ margin: 0, includeFontPadding: false }}
          keyboardType={keyboardType ?? "default"}
          autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
          autoCorrect={false}
          secureTextEntry={hidden}
          autoComplete={autoComplete}
          textContentType={textContentType}
          editable={editable}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => {
            setFocused(true);
            if (fieldKey) onFieldFocus?.(fieldKey);
          }}
          onBlur={() => {
            setFocused(false);
            if (value.length > 0) setTouched(true);
          }}
          submitBehavior={onSubmitEditing ? "submit" : "blurAndSubmit"}
          underlineColorAndroid="transparent"
          accessibilityLabel={label}
          accessibilityHint={showError ? (error ?? undefined) : hint}
        />
        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Mostrar contraseña" : "Ocultar contraseña"}
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={10}
            className="ml-2 active:opacity-60"
          >
            <Icon name={hidden ? "visibility" : "visibility-off"} size={20} colorClassName="accent-muted" />
          </Pressable>
        ) : null}
      </View>
      {showError ? (
        <Text className={`${T.caption} mt-1.5 px-1 text-brand-ink`} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text className={`${T.caption} mt-1.5 px-1 text-muted`}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function ProfileScreen() {
  const { profile, loading, busy, error, signIn, signUp, signOut } = useAuth();
  const [mode, setMode] = useState<AuthMode>("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const emailRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  // Posición del formulario y de cada campo dentro del scroll, para llevar el
  // campo enfocado (y el botón) por encima del teclado.
  const formY = useRef(0);
  const fieldY = useRef<Record<string, number>>({});
  const focusedField = useRef<string | null>(null);

  const revealFocused = useCallback(() => {
    const key = focusedField.current;
    if (!key) return;
    const y = formY.current + (fieldY.current[key] ?? 0);
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
  }, []);

  useEffect(() => {
    // En Android (borde a borde) la ventana no se encoge con el teclado: se
    // suma su alto al final del scroll y se sube el campo a mano. En iOS lo
    // hace `automaticallyAdjustKeyboardInsets`.
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
      setTimeout(revealFocused, Platform.OS === "ios" ? 250 : 60);
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      focusedField.current = null;
    });
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [revealFocused]);

  const keyboardOpen = keyboardHeight > 0;
  const onFieldFocus = useCallback(
    (key: string) => {
      focusedField.current = key;
      if (keyboardOpen) setTimeout(revealFocused, 30);
    },
    [keyboardOpen, revealFocused],
  );
  const onFieldLayout = useCallback((key: string, y: number) => {
    fieldY.current[key] = y;
  }, []);
  const onFormLayout = useCallback((event: LayoutChangeEvent) => {
    formY.current = event.nativeEvent.layout.y;
  }, []);

  const emailValid = EMAIL_PATTERN.test(email.trim());
  const passwordValid = password.length >= 6;
  const submitDisabled = busy || !emailValid || !passwordValid;
  const version = Constants.expoConfig?.version ?? "1.0.0";

  const close = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
  };

  const submit = () => {
    if (submitDisabled) return;
    Keyboard.dismiss();
    hapticTap();
    if (mode === "register") {
      void signUp(email, password, fullName);
      return;
    }
    void signIn(email, password);
  };

  return (
    <View className="flex-1 bg-surface">
    <SafeAreaView style={{ flex: 1 }} edges={Platform.OS === "ios" ? ["bottom"] : ["top", "bottom"]}>
      <View className="flex-row items-center px-5 pb-2 pt-4">
        <Text className={`${T.largeTitle} min-w-0 flex-1 text-ink`} accessibilityRole="header">
          {profile ? "Perfil" : "Tu cuenta"}
        </Text>
        <IconButton icon="close" accessibilityLabel="Cerrar perfil" onPress={close} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 40 + (Platform.OS === "android" ? keyboardHeight : 0),
          flexGrow: 1,
        }}
      >
        {loading ? (
          <View className="items-center py-16">
            <ActivityIndicator size="small" colorClassName="accent-ink" />
            <Text className={`${T.sub} mt-2 text-muted`}>Cargando perfil…</Text>
          </View>
        ) : profile ? (
          <View>
            <View className="mt-2 flex-row items-center bg-grouped p-4" style={{ borderRadius: 20, ...CONTINUOUS }}>
              <Avatar uri={profile.avatarUrl} name={profile.fullName ?? profile.email} size={60} />
              <View className="ml-4 min-w-0 flex-1">
                <Text className={`${T.title2} text-ink`} numberOfLines={1}>
                  {profile.fullName ?? "Tu cuenta"}
                </Text>
                {profile.email ? (
                  <Text className={`${T.sub} mt-0.5 text-muted`} numberOfLines={1}>
                    {profile.email}
                  </Text>
                ) : null}
                {profile.role === "admin" ? (
                  <View className="mt-2 flex-row">
                    <Chip label="Administrador" icon="shield" tone="brand" />
                  </View>
                ) : null}
              </View>
            </View>

            {error ? <Notice tone="danger" text={error} className="mt-4" /> : null}

            <MyContributions userId={profile.id} />

            <Group title="Acerca de">
              <InfoRow label="Rutas Univalle" value={`Versión ${version}`} />
              <InfoRow label="Sede" value="Meléndez, Cali" divider />
              <InfoRow label="Datos del mapa" value="© OpenStreetMap" divider />
            </Group>

            <Group footer="El mapa y las rutas siguen funcionando sin sesión.">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar sesión"
                onPress={() => {
                  void signOut();
                }}
                className="items-center py-3.5 active:bg-fill"
              >
                <Text className={`${T.bodyStrong} text-brand-ink`}>Cerrar sesión</Text>
              </Pressable>
            </Group>
          </View>
        ) : (
          <View>
            <Text className={`${T.body} text-muted`}>
              {mode === "register"
                ? "Crea tu cuenta en segundos con tu correo."
                : "Entra con tu correo para aportar información y reportar vías cerradas."}
            </Text>

            <View onLayout={onFormLayout} className="mt-5">
              <SegmentedControl
                options={[
                  { id: "login", label: "Entrar" },
                  { id: "register", label: "Crear cuenta" },
                ]}
                value={mode}
                onChange={setMode}
                className="mb-5"
              />

              {error ? <Notice tone="danger" text={error} className="mb-4" /> : null}

              {mode === "register" ? (
                <Field
                  label="Nombre"
                  value={fullName}
                  onChange={setFullName}
                  placeholder="Cómo quieres que te vean (opcional)"
                  autoComplete="name"
                  textContentType="name"
                  editable={!busy}
                  returnKeyType="next"
                  onSubmitEditing={() => emailRef.current?.focus()}
                  fieldKey="name"
                  onFieldFocus={onFieldFocus}
                  onFieldLayout={onFieldLayout}
                />
              ) : null}
              <Field
                label="Correo"
                value={email}
                onChange={setEmail}
                placeholder="nombre@correounivalle.edu.co"
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                editable={!busy}
                inputRef={emailRef}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                error={email.trim() && !emailValid ? "Revisa el correo: falta algo como nombre@dominio.co" : null}
                fieldKey="email"
                onFieldFocus={onFieldFocus}
                onFieldLayout={onFieldLayout}
              />
              <Field
                label="Contraseña"
                value={password}
                onChange={setPassword}
                placeholder={mode === "register" ? "Crea una contraseña" : "Tu contraseña"}
                secure
                autoComplete={mode === "register" ? "off" : "password"}
                textContentType="password"
                editable={!busy}
                inputRef={passwordRef}
                returnKeyType="go"
                onSubmitEditing={submit}
                error={password && !passwordValid ? "Usa al menos 6 caracteres" : null}
                hint={mode === "register" ? "Mínimo 6 caracteres" : undefined}
                fieldKey="password"
                onFieldFocus={onFieldFocus}
                onFieldLayout={onFieldLayout}
              />

              <Button
                label={busy ? "Enviando…" : mode === "register" ? "Crear cuenta" : "Entrar"}
                accessibilityLabel={mode === "register" ? "Crear cuenta" : "Entrar"}
                disabled={submitDisabled && !busy}
                loading={busy}
                onPress={submit}
                className="mt-1"
              />
            </View>

            <View className="mt-8 bg-grouped px-4 py-3" style={{ borderRadius: 20, ...CONTINUOUS }}>
              <Text className={`${T.subStrong} mb-1 text-muted`}>Con tu cuenta puedes</Text>
              {BENEFITS.map((item) => (
                <View key={item.icon} className="flex-row items-center py-1.5">
                  <Icon name={item.icon} size={17} colorClassName="accent-ink-2" />
                  <Text className={`${T.sub} ml-2.5 flex-1 text-ink-2`}>{item.text}</Text>
                </View>
              ))}
            </View>
            <Text className={`${T.caption} mt-3 px-1 text-center text-muted`}>
              El mapa y las rutas funcionan sin cuenta.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
    </View>
  );
}
