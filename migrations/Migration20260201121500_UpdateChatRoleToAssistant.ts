import { Migration } from '@mikro-orm/migrations';

export class Migration20260201121500_UpdateChatRoleToAssistant extends Migration {

  override async up(): Promise<void> {
    this.addSql(`update "chat_messages" set "role" = 'assistant' where "role" = 'model';`);
  }

  override async down(): Promise<void> {
    this.addSql(`update "chat_messages" set "role" = 'model' where "role" = 'assistant';`);
  }

}
