import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { pair } from '@/lib/api';

interface PairingScreenProps {
  onPaired: () => void;
}

export function PairingScreen({ onPaired }: PairingScreenProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const formatCode = (value: string): string => {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    if (digits.length > 3) {
      return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    }
    return digits;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCode(formatCode(e.target.value));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawCode = code.replace(/\D/g, '');

    if (rawCode.length !== 6) {
      setError('Please enter a 6-digit code');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await pair(rawCode);
      onPaired();
    } catch (err) {
      setError((err as Error).message || 'Failed to pair');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle>Remote Agent</CardTitle>
          <CardDescription>
            Enter the pairing code shown on your computer.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent>
            <Input
              type="text"
              inputMode="numeric"
              placeholder="XXX-XXX"
              value={code}
              onChange={handleChange}
              className="text-center text-2xl tracking-widest"
              autoFocus
              disabled={loading}
            />
            {error && (
              <p className="mt-2 text-sm text-destructive text-center">{error}</p>
            )}
          </CardContent>
          <CardFooter>
            <Button
              type="submit"
              className="w-full"
              disabled={loading || code.replace(/\D/g, '').length !== 6}
            >
              {loading ? 'Pairing...' : 'Pair'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
