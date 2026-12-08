import React, { useEffect, useState } from "react";
import { login, LoginError, type LoginResult } from "../api/auth";
import { PasswordInput } from "../components/common/PasswordInput";

// Define the props for the LoginPage, including the callback
type LoginPageProps = {
    onLoginSuccess: (result: LoginResult) => void;
};


type InputFieldProps = {
    id: string;
    label: string;
    type?: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    placeholder?: string;
    disabled?: boolean;
};
// A simple, reusable Input component
const InputField = ({
    id,
    label,
    type = "text",
    value,
    onChange,
    placeholder,
    disabled,
}: InputFieldProps) => (
    <div>
        <label htmlFor={id} className="block text-sm font-medium text-zinc-700">
            {label}
        </label>
        <div className="mt-1">
            <input
                id={id}
                name={id}
                type={type}
                required
                disabled={disabled}
                className="appearance-none block w-full px-3 py-2 border border-zinc-300 rounded-md shadow-sm placeholder-zinc-400 text-zinc-900 focus:outline-none focus:ring-zinc-500 focus:border-zinc-500 sm:text-sm"
                value={value}
                onChange={onChange}
                placeholder={placeholder}
            />
        </div>
    </div>
);

type SignInFeedback = {
    username: string;
    message: string;
    code?: LoginError["details"]["code"];
    remainingAttempts?: number;
    retryAt: number;
};

function lockoutWarning(remaining?: number) {
    if (remaining === 1) return "One more incorrect password will permanently lock your account.";
    if (remaining && remaining > 1) return `${remaining} more incorrect passwords will permanently lock your account.`;
    return "Repeated incorrect passwords will permanently lock your account.";
}

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [feedback, setFeedback] = useState<SignInFeedback | null>(null);
    const [now, setNow] = useState(Date.now);
    const [loading, setLoading] = useState(false);
    const current = feedback?.username === username ? feedback : null;
    const retryAt = current?.retryAt ?? 0;
    const secondsLeft = Math.max(0, Math.ceil((retryAt - now) / 1000));
    const coolingDown = secondsLeft > 0;
    const locked = current?.code === "ACCOUNT_LOCKED";
    const disabled = loading || coolingDown || locked;
    const countdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;
    const signInLabel = coolingDown ? `Try again in ${countdown}` : "Sign in";

    useEffect(() => {
        if (!coolingDown) return;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [coolingDown]);

    const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (disabled) return;
        setLoading(true);

        try {
            const data = await login(username, password);
            onLoginSuccess(data);
        } catch (err) {
            const { code, remainingAttempts, retryAfterSeconds } = err instanceof LoginError ? err.details : {};
            const receivedAt = Date.now();
            setNow(receivedAt);
            setFeedback({
                username,
                message: err instanceof Error ? err.message : "Unable to sign in. Please try again.",
                code,
                remainingAttempts,
                retryAt: code === "LOGIN_COOLDOWN" && retryAfterSeconds ? receivedAt + retryAfterSeconds * 1000 : 0,
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-zinc-100 flex flex-col justify-center items-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <h2 className="mt-6 text-center text-3xl font-extrabold text-zinc-900">
                    Sign in to your account
                </h2>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow-xl sm:rounded-lg sm:px-10">
                    <form className="space-y-6" onSubmit={handleLogin}>
                        <InputField
                            id="username"
                            label="Username"
                            value={username}
                            disabled={loading}
                            onChange={(e) => {
                                setUsername(e.target.value);
                                setNow(Date.now());
                            }}
                            placeholder="Enter your username"
                        />

                        <PasswordInput
                            id="password"
                            label="Password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            required
                        />

                        {current ? (
                            <div id="login-feedback" role="alert" className="space-y-1 rounded-md bg-red-50 p-4 text-sm text-red-800">
                                <p className="font-medium">
                                    {retryAt > 0 && !coolingDown ? "You can sign in again." : current.message}
                                </p>
                                {!locked && <p>{lockoutWarning(current.remainingAttempts)}</p>}
                            </div>
                        ) : (
                            <p id="login-feedback" className="text-sm text-zinc-600">{lockoutWarning()}</p>
                        )}

                        <button
                            type="submit"
                            aria-describedby="login-feedback"
                            disabled={disabled}
                            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-zinc-800 hover:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-zinc-600 disabled:bg-zinc-500"
                        >
                            {loading ? "Signing in..." : signInLabel}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
