// src/auth/strategies/github.strategy.ts

import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-github2';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { OAuthStateStore } from './oauth-state.store';
import axios from 'axios';
import { isEmail } from 'class-validator';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, 'github') {
    constructor(private configService: ConfigService) {
        const clientID = configService.get<string>('GITHUB_CLIENT_ID');
        const clientSecret = configService.get<string>('GITHUB_CLIENT_SECRET');

        if (!clientID || !clientSecret) {
            throw new Error('GitHub OAuth credentials not found');
        }

        super({
            clientID,
            clientSecret,
            callbackURL: `${configService.get<string>('BASE_URL')}/auth/github/callback`,
            scope: ['user:email'],
            store: new OAuthStateStore('github'),
        });
    }

    async validate(accessToken: string, refreshToken: string, profile: any) {
        // GitHub's profile emails do not guarantee that the address is verified.
        // Read the authenticated user's verified primary address through GitHub's official API.
        try {
            const { data } = await axios.get<Array<{ email: string; primary: boolean; verified: boolean }>>(
                'https://api.github.com/user/emails',
                { headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, timeout: 10000, maxRedirects: 0 },
            );
            const address = data.find(entry => entry.primary === true && entry.verified === true && isEmail(entry.email));
            if (address) return { email: address.email, name: profile.displayName || profile.username, provider: 'github' };
        } catch {
            // Never include OAuth credentials or upstream error details in an auth failure.
        }
        throw new UnauthorizedException('A verified email is required');
    }
}
