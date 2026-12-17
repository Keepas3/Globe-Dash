import { Injectable, signal } from '@angular/core';

@Injectable({providedIn:'root'})
export class AuthService {
    readonly user = signal(localStorage.getItem('user'));

    login(name:string, password:string): boolean {
        if(name!== 'user' || password!=='password') return false;
        localStorage.setItem('user',name);
        this.user.set(name);
        return true;
    }

    logout(): void {
        localStorage.removeItem('user');
        this.user.set(null);
    }
}