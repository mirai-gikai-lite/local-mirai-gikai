/**
 * Rubyful V2 Client
 * ふりがな表示を管理するクライアントユーティリティ
 */

import { getRubyEnabledFromStorage, setRubyEnabledToStorage } from "./storage";

// DOM操作用の定数
const SELECTORS = {
  RUBYFUL_RT: ".rubyful-rt",
} as const;

const CLASSES = {
  HIDDEN: "hidden",
  // ルビ表示中であることをCSSへ伝える目印（styles.css の行間調整用）
  RUBY_ENABLED: "ruby-enabled",
} as const;

class RubyfulClient {
  private isEnabled = false;

  /**
   * ルビ要素の表示状態を更新
   */
  private updateRubyVisibility(visible: boolean): void {
    document.documentElement.classList.toggle(CLASSES.RUBY_ENABLED, visible);

    const action = visible ? "remove" : "add";

    // Rubyful V2で自動生成されたルビ
    document.querySelectorAll(SELECTORS.RUBYFUL_RT).forEach((element) => {
      element.classList[action](CLASSES.HIDDEN);
    });
  }

  /**
   * 新しく追加されたルビ要素を処理
   */

  /**
   * 保存済みの設定を <html> のクラスへ反映する（初期表示用）
   * ルビ要素が生成される前に行間を広げ、表示の跳ねを防ぐ
   */
  syncEnabledClass(): void {
    this.isEnabled = getRubyEnabledFromStorage();
    document.documentElement.classList.toggle(
      CLASSES.RUBY_ENABLED,
      this.isEnabled
    );
  }

  /**
   * ルビを表示
   */
  show() {
    this.isEnabled = true;
    setRubyEnabledToStorage(true);
    this.updateRubyVisibility(true);
  }

  /**
   * ルビを非表示
   */
  hide() {
    this.isEnabled = false;
    setRubyEnabledToStorage(false);
    this.updateRubyVisibility(false);
  }

  /**
   * ルビの表示状態を切り替え
   */
  toggle() {
    if (this.isEnabled) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * 現在の表示状態を取得
   */
  getIsEnabled(): boolean {
    return this.isEnabled;
  }

  /**
   * LocalStorageから表示状態を取得
   */
  getIsEnabledFromStorage(): boolean {
    return getRubyEnabledFromStorage();
  }
}

// シングルトンインスタンスをexport
export const rubyfulClient = new RubyfulClient();

// 関連コンポーネントもexport
export { RubyfulInitializer } from "./initializer";
export { RubyToggle } from "./ruby-toggle";
