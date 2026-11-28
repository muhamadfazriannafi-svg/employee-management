import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { ToastService } from '../../../shared/components/toast/toast.component';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
    remember: [true],
  });

  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly errorMessage = signal('');
  readonly year = new Date().getFullYear();

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  submit(): void {
    if (this.submitting()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set('');
    this.submitting.set(true);

    const { username, password, remember } = this.form.getRawValue();

    // Small delay so the loading state is visible, mirroring a real request.
    setTimeout(() => {
      const success = this.auth.login(username, password, remember);
      this.submitting.set(false);

      if (success) {
        this.router.navigate(['/dashboard']);
      } else {
        this.errorMessage.set('Username atau password salah.');
        this.form.controls.password.reset();
      }
    }, 500);
  }

  /** The demo has no backend, so this only explains how to get a reset. */
  forgotPassword(): void {
    this.toast.info(
      'Lupa password?',
      'Hubungi administrator untuk reset password. Demo credential: admin / admin123.',
    );
  }
}
