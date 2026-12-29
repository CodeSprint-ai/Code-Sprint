import { Injectable, UnauthorizedException } from '@nestjs/common';
import { OAuthStateStore } from './oauth-state.store';
import { isEmail } from 'class-validator';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile } from 'passport-google-oauth20';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
    constructor(private configService: ConfigService) {
        const clientID = configService.get<string>('GOOGLE_CLIENT_ID');
        const clientSecret = configService.get<string>('GOOGLE_CLIENT_SECRET');

        if (!clientID || !clientSecret) {
            throw new Error('Google OAuth credentials not found');
        }

        super({
            clientID,
            clientSecret,
            callbackURL: `${configService.get<string>('BASE_URL')}/auth/google/callback`,
            scope: ['email', 'profile'],
            passReqToCallback: true,
            store: new OAuthStateStore('google'),
        });
    }

    async validate(
        req: Request,
        accessToken: string,
        refreshToken: string,
        profile: Profile,
    ): Promise<any> {
        const email = profile.emails?.[0] as { value: string; verified?: boolean } | undefined;
        if (!email || email.verified !== true || !isEmail(email.value)) {
            throw new UnauthorizedException('A verified email is required');
        }
        return { email: email.value, name: profile.displayName, provider: 'google' };
    }
}
