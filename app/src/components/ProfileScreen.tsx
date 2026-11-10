import { type ComponentRef, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/auth";
import { Icon } from "@/components/Icon";
import { MyContributions } from "@/components/MyContributions";
import { Button, IconButton } from "@/components/ui/Button";
import { Chip, Notice, SegmentedControl } from "@/components/ui/parts";
import { T } from "@/components/ui/type";
import { useMapPanel } from "@/map-panel";

type AuthMode = "login" | "register";
type TextInputRef = ComponentRef<typeof TextInput>;

function Avatar({ uri, size }: { uri: string | null; size: number }) {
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

  return (
    <View className="items-center justify-center rounded-full bg-surface" style={{ width: size, height: size }}>
      <Icon name="person" size={Math.round(size * 0.45)} colorClassName="accent-faint" />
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
}) {
  const [hidden, setHidden] = useState(Boolean(secure));
  const [focused, setFocused] = useState(false);

  return (
    <View className="mb-3.5">
      <Text className="mb-1.5 text-[13px] font-semibold text-ink-2">{label}</Text>
      <View
        className={`h-13 flex-row items-center rounded-2xl border-2 bg-grouped px-3.5 ${
          focused ? "border-ink bg-surface" : "border-transparent"
        }`}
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
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          blurOnSubmit={!onSubmitEditing}
          underlineColorAndroid="transparent"
          accessibilityLabel={label}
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
    </View>
  );
}

export function ProfileScreen() {
  const { profile, loading, busy, error, signIn, signUp, signOut } = useAuth();
  const { setProfileOpen } = useMapPanel();
  const [mode, setMode] = useState<AuthMode>("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const emailRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);

  const submitDisabled = busy || email.trim().length === 0 || password.length < 6;

  const submit = () => {
    if (submitDisabled) return;
    Keyboard.dismiss();
    if (mode === "register") {
      void signUp(email, password, fullName);
      return;
    }
    void signIn(email, password);
  };

  const subtitle = profile
    ? (profile.fullName ?? profile.email ?? "Tu cuenta")
    : mode === "register"
      ? "Crea tu cuenta"
      : "Entra con tu correo";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffff" }} edges={["top"]}>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, paddingTop: 8, flexGrow: 1 }}
      >
        <View className="mb-6 flex-row items-start">
          <View className="min-w-0 flex-1 pr-3">
            <Text className={`${T.largeTitle} text-ink`}>Perfil</Text>
            <Text className={`${T.body} mt-1 text-muted`} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          <IconButton
            icon="close"
            accessibilityLabel="Cerrar perfil"
            onPress={() => {
              Keyboard.dismiss();
              setProfileOpen(false);
            }}
            className="mt-1"
          />
        </View>

        {loading ? (
          <View className="items-center py-16">
            <ActivityIndicator size="small" colorClassName="accent-ink" />
            <Text className={`${T.sub} mt-2 text-muted`}>Cargando perfil…</Text>
          </View>
        ) : profile ? (
          <View>
            <View className="items-center rounded-3xl bg-grouped px-5 py-6">
              <Avatar uri={profile.avatarUrl} size={80} />
              <Text className={`${T.title2} mt-3.5 text-center text-ink`}>{profile.fullName ?? "Tu cuenta"}</Text>
              {profile.email ? (
                <Text className={`${T.sub} mt-1 text-center text-muted`}>{profile.email}</Text>
              ) : null}
              {profile.role === "admin" ? (
                <View className="mt-3 items-center">
                  <Chip label="Administrador" icon="shield" tone="brand" />
                </View>
              ) : null}
            </View>

            {error ? <Notice tone="danger" text={error} className="mt-4" /> : null}

            <MyContributions userId={profile.id} />

            <Button
              label="Cerrar sesión"
              icon="logout"
              variant="outline"
              accessibilityLabel="Cerrar sesión"
              onPress={() => {
                void signOut();
              }}
              className="mt-8"
            />
          </View>
        ) : (
          <View>
            <SegmentedControl
              options={[
                { id: "login", label: "Entrar" },
                { id: "register", label: "Crear cuenta" },
              ]}
              value={mode}
              onChange={setMode}
              className="mb-5"
            />

            <Text className={`${T.sub} mb-5 text-muted`}>
              El mapa se puede usar sin cuenta. Con una cuenta puedes aportar información de los espacios y seguir su revisión.
            </Text>

            {error ? <Notice tone="danger" text={error} className="mb-4" /> : null}

            {mode === "register" ? (
              <Field
                label="Nombre"
                value={fullName}
                onChange={setFullName}
                placeholder="Opcional"
                autoComplete="name"
                textContentType="name"
                editable={!busy}
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
              />
            ) : null}
            <Field
              label="Correo"
              value={email}
              onChange={setEmail}
              placeholder="ivan.p@example.net"
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
              editable={!busy}
              inputRef={emailRef}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <Field
              label="Contraseña"
              value={password}
              onChange={setPassword}
              placeholder="Mínimo 6 caracteres"
              secure
              autoComplete="password"
              textContentType="password"
              editable={!busy}
              inputRef={passwordRef}
              returnKeyType="go"
              onSubmitEditing={submit}
            />

            <Button
              label={busy ? "Enviando…" : mode === "register" ? "Crear cuenta" : "Entrar"}
              accessibilityLabel={mode === "register" ? "Crear cuenta" : "Entrar"}
              disabled={submitDisabled && !busy}
              loading={busy}
              onPress={submit}
              className="mt-3"
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
