import { Migration } from '@mikro-orm/migrations';

export class Migration20260201121500_UpdateChatRoleToAssistant extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "chat_messages" drop constraint if exists "chat_messages_role_check";`);

    this.addSql(`update "chat_messages" set "role" = 'assistant' where "role" = 'model';`);

    this.addSql(`alter table "chat_messages" add constraint "chat_messages_role_check" check ("role" in ('user', 'assistant', 'system'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "chat_messages" drop constraint if exists "chat_messages_role_check";`);

    this.addSql(`update "chat_messages" set "role" = 'model' where "role" = 'assistant';`);

    this.addSql(`alter table "chat_messages" add constraint "chat_messages_role_check" check ("role" in ('user', 'model'));`);
  }

}
