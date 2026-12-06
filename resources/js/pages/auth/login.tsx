import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import InputError from '@/components/input-error';
import PinPad from '@/components/pin-pad';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import {
    getRememberedUsername,
    rememberUsername,
} from '@/lib/remembered-username';

type Props = {
    status?: string;
    // Set only on a demo deployment.
    demoLogins?:
        | {
              key: string;
              label: string;
              hint: string;
              username: string;
              pin: string;
          }[]
        | null;
};

export default function Login({ status, demoLogins }: Props) {
    const [remembered] = useState(getRememberedUsername);
    const form = useForm({ username: remembered, pin: '' });

    // Signed out inside the demo tablet frame: show the login full-window.
    useEffect(() => {
        if (window.self !== window.top) {
            window.top!.location.href = window.location.href;
        }
    }, []);

    const canSubmit =
        form.data.username.trim() !== '' &&
        form.data.pin.length >= 4 &&
        !form.processing;

    function submit() {
        if (!canSubmit) {
            return;
        }

        rememberUsername(form.data.username.trim());

        form.post('/login/pin', {
            onFinish: () => form.reset('pin'),
        });
    }

    return (
        <>
            <Head title="Log in" />

            {/* Breaks out of the narrow auth card on wide screens so the keypad
                and the Sign in button both fit on a tablet. */}
            <div className="grid gap-6 md:relative md:left-1/2 md:w-[42rem] md:-translate-x-1/2 md:grid-cols-2 md:items-center md:gap-10">
                <div className="space-y-6">
                    <div className="grid gap-2">
                        <Label htmlFor="username">Username</Label>
                        <Input
                            id="username"
                            value={form.data.username}
                            onChange={(event) =>
                                form.setData('username', event.target.value)
                            }
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    submit();
                                }
                            }}
                            autoFocus={remembered === ''}
                            autoCapitalize="none"
                            autoCorrect="off"
                            autoComplete="username"
                            placeholder="first.last"
                            className="h-14 rounded-xl text-lg"
                        />
                    </div>

                    <InputError
                        className="min-h-5 text-center"
                        message={form.errors.pin ?? form.errors.username}
                    />

                    <Button
                        type="button"
                        size="xl"
                        className="hidden w-full md:inline-flex"
                        disabled={!canSubmit}
                        onClick={submit}
                        data-test="login-button"
                    >
                        {form.processing && <Spinner />}
                        Sign in
                    </Button>

                    <p className="hidden text-center text-sm text-muted-foreground md:block">
                        <TextLink href="/login/password">
                            Use email and password instead
                        </TextLink>
                    </p>
                </div>

                <PinPad
                    value={form.data.pin}
                    onChange={(pin) => form.setData('pin', pin)}
                    onSubmit={submit}
                    disabled={form.processing}
                    invalid={Boolean(form.errors.pin)}
                />

                <div className="space-y-4 md:hidden">
                    <Button
                        type="button"
                        size="xl"
                        className="w-full"
                        disabled={!canSubmit}
                        onClick={submit}
                    >
                        {form.processing && <Spinner />}
                        Sign in
                    </Button>
                    <p className="text-center text-sm text-muted-foreground">
                        <TextLink href="/login/password">
                            Use email and password instead
                        </TextLink>
                    </p>
                </div>

                {demoLogins && (
                    <div className="rounded-2xl border border-dashed bg-muted/40 p-4 text-center md:col-span-2">
                        <p className="text-sm font-semibold">Try the demo as</p>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            {demoLogins.map((demo) => (
                                <Button
                                    key={demo.key}
                                    type="button"
                                    variant="outline"
                                    className="h-auto flex-col gap-0.5 py-3"
                                    disabled={form.processing}
                                    onClick={() => {
                                        router.post('/login/pin', {
                                            username: demo.username,
                                            pin: demo.pin,
                                        });
                                    }}
                                >
                                    <span className="text-base font-semibold">
                                        {demo.label}
                                    </span>
                                    <span className="text-xs font-normal text-muted-foreground">
                                        {demo.hint}
                                    </span>
                                </Button>
                            ))}
                        </div>
                    </div>
                )}

                {status && (
                    <p className="text-center text-sm font-medium text-green-600 md:col-span-2">
                        {status}
                    </p>
                )}
            </div>
        </>
    );
}

Login.layout = {
    title: 'Welcome back',
    description: 'Enter your username and PIN',
};
