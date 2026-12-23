import { type DynamicModule, Module } from '@nestjs/common';
import { MailService } from './mail.service';
import type { IMailjetAsyncOptions, IMailjetOptions } from './mailjet.interfaces';

/**
 * THE MAIL of the application: ONE `MailService`, built at start-up and global, imported once (the root module) and
 * injected everywhere. `forRoot` when the options are known, `forRootAsync` when they come from the configuration of
 * the application.
 */
@Module({})
export class MailjetModule {
    static forRoot(options: IMailjetOptions): DynamicModule {
        return MailjetModule.forRootAsync({
            useFactory: (): IMailjetOptions => {
                return options;
            },
        });
    }

    static forRootAsync(options: IMailjetAsyncOptions): DynamicModule {
        return {
            module: MailjetModule,
            global: true,
            imports: options.imports,
            providers: [
                {
                    provide: MailService,
                    useFactory: async (...args: unknown[]): Promise<MailService> => {
                        return new MailService(await options.useFactory(...args));
                    },
                    inject: options.inject,
                },
            ],
            exports: [
                MailService,
            ],
        };
    }
}
