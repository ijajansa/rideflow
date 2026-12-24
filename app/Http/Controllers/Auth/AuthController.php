<?php
namespace App\Http\Controllers\Auth;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

class AuthController extends Controller {
    public function showLogin(Request $r) {
        if ($r->user()) return redirect($r->user()->homePath());
        return Inertia::render('auth/login', ['intended' => $r->query('intended')]);
    }
    public function login(Request $r) {
        $data = $r->validate(['email'=>'required|email','password'=>'required|string']);
        if (!Auth::attempt($data, $r->boolean('remember'))) {
            return back()->withErrors(['email'=>'These credentials do not match our records.'])->onlyInput('email');
        }
        $r->session()->regenerate();
        if ($r->user()->status !== 'active') { Auth::logout(); return back()->withErrors(['email'=>'Your account is inactive. Please contact support.']); }
        $intended = $r->query('intended');
        return redirect($intended && str_starts_with($intended, '/') && !str_starts_with($intended, '//') ? $intended : $r->user()->homePath());
    }
    public function showRegister(Request $r) { return Inertia::render('auth/register', ['intended' => $r->query('intended')]); }
    public function register(Request $r) {
        $data = $r->validate(['name'=>'required|string|max:120','email'=>'required|email|unique:users,email','phone'=>'nullable|string|max:30','password'=>['required','confirmed',Password::min(8)]]);
        $user = User::create([...$data, 'role'=>'customer', 'status'=>'active']);
        Auth::login($user);
        $intended = $r->query('intended');
        return redirect($intended && str_starts_with($intended, '/') && !str_starts_with($intended, '//') ? $intended : '/my/bookings')->with('success','Welcome to RideFlow Rentals!');
    }
    public function logout(Request $r) {
        Auth::logout(); $r->session()->invalidate(); $r->session()->regenerateToken();
        return redirect('/');
    }
}
