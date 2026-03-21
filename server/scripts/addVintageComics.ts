// DISABLED: 
// DISABLED:   process.env.VITE_SUPABASE_URL!,
// DISABLED:   process.env.SUPABASE_SERVICE_ROLE_KEY!
// DISABLED: );
// DISABLED: 
// DISABLED: const vintageComics = [
// DISABLED:   {
// DISABLED:     series: "Amazing Spider-Man",
// DISABLED:     issue_number: "129",
// DISABLED:     title: "Amazing Spider-Man #129",
// DISABLED:     cover_year: 1974,
// DISABLED:     cover_month: 2,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of The Punisher",
// DISABLED:     era: "Bronze",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/9/30/4bc6417eae61d.jpg",
// DISABLED:     estimated_value: 3500
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Giant-Size X-Men",
// DISABLED:     issue_number: "1",
// DISABLED:     title: "Giant-Size X-Men #1",
// DISABLED:     cover_year: 1975,
// DISABLED:     cover_month: 5,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of new X-Men (Storm, Nightcrawler, Colossus, Thunderbird)",
// DISABLED:     era: "Bronze",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/a/10/4bc6417e0db9b.jpg",
// DISABLED:     estimated_value: 2500
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Incredible Hulk",
// DISABLED:     issue_number: "181",
// DISABLED:     title: "Incredible Hulk #181",
// DISABLED:     cover_year: 1974,
// DISABLED:     cover_month: 11,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First full appearance of Wolverine",
// DISABLED:     era: "Bronze",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/c/10/4bc475d953c82.jpg",
// DISABLED:     estimated_value: 8500
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "X-Men",
// DISABLED:     issue_number: "1",
// DISABLED:     title: "X-Men #1",
// DISABLED:     cover_year: 1963,
// DISABLED:     cover_month: 9,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of the X-Men, Magneto",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/c/b0/4bc6494ed6eb4.jpg",
// DISABLED:     estimated_value: 25000
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Amazing Fantasy",
// DISABLED:     issue_number: "15",
// DISABLED:     title: "Amazing Fantasy #15",
// DISABLED:     cover_year: 1962,
// DISABLED:     cover_month: 8,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of Spider-Man",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/9/30/4bc4a8c1be6c1.jpg",
// DISABLED:     estimated_value: 125000
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "New Mutants",
// DISABLED:     issue_number: "98",
// DISABLED:     title: "New Mutants #98",
// DISABLED:     cover_year: 1991,
// DISABLED:     cover_month: 2,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of Deadpool",
// DISABLED:     era: "Copper",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/5/a0/4c0035c379cc6.jpg",
// DISABLED:     estimated_value: 800
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Amazing Spider-Man",
// DISABLED:     issue_number: "300",
// DISABLED:     title: "Amazing Spider-Man #300",
// DISABLED:     cover_year: 1988,
// DISABLED:     cover_month: 5,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First full appearance of Venom",
// DISABLED:     era: "Copper",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/a/03/4bc69e18c7dae.jpg",
// DISABLED:     estimated_value: 1200
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Avengers",
// DISABLED:     issue_number: "1",
// DISABLED:     title: "Avengers #1",
// DISABLED:     cover_year: 1963,
// DISABLED:     cover_month: 9,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of The Avengers",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/c/60/4bc699d2d2de4.jpg",
// DISABLED:     estimated_value: 18000
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Fantastic Four",
// DISABLED:     issue_number: "1",
// DISABLED:     title: "Fantastic Four #1",
// DISABLED:     cover_year: 1961,
// DISABLED:     cover_month: 11,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of Fantastic Four, Mole Man",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/3/a0/4c36215d18a20.jpg",
// DISABLED:     estimated_value: 85000
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Iron Man",
// DISABLED:     issue_number: "1",
// DISABLED:     title: "Iron Man #1",
// DISABLED:     cover_year: 1968,
// DISABLED:     cover_month: 5,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First solo Iron Man series",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/c/60/4bc6879b7b74d.jpg",
// DISABLED:     estimated_value: 3200
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Captain America",
// DISABLED:     issue_number: "100",
// DISABLED:     title: "Captain America #100",
// DISABLED:     cover_year: 1968,
// DISABLED:     cover_month: 4,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First issue of solo Captain America series",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/9/b0/4bb6f8a3915b4.jpg",
// DISABLED:     estimated_value: 1800
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Tales of Suspense",
// DISABLED:     issue_number: "39",
// DISABLED:     title: "Tales of Suspense #39",
// DISABLED:     cover_year: 1963,
// DISABLED:     cover_month: 3,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of Iron Man",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/e/d0/4bc697c6dbfa8.jpg",
// DISABLED:     estimated_value: 35000
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Journey Into Mystery",
// DISABLED:     issue_number: "83",
// DISABLED:     title: "Journey Into Mystery #83",
// DISABLED:     cover_year: 1962,
// DISABLED:     cover_month: 8,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of Thor",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/1/00/4bc5a42e42fe4.jpg",
// DISABLED:     estimated_value: 28000
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Amazing Spider-Man",
// DISABLED:     issue_number: "1",
// DISABLED:     title: "Amazing Spider-Man #1",
// DISABLED:     cover_year: 1963,
// DISABLED:     cover_month: 3,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First issue of Amazing Spider-Man, first J. Jonah Jameson and Chameleon",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/f/50/4bc6a0cc88a8b.jpg",
// DISABLED:     estimated_value: 75000
// DISABLED:   },
// DISABLED:   {
// DISABLED:     series: "Amazing Spider-Man",
// DISABLED:     issue_number: "50",
// DISABLED:     title: "Amazing Spider-Man #50",
// DISABLED:     cover_year: 1967,
// DISABLED:     cover_month: 7,
// DISABLED:     publisher: "Marvel",
// DISABLED:     is_key_issue: true,
// DISABLED:     key_reason: "First appearance of Kingpin, iconic Spider-Man No More cover",
// DISABLED:     era: "Silver",
// DISABLED:     cover_image: "https://i.annihil.us/u/prod/marvel/i/mg/3/50/4bc691e587e7a.jpg",
// DISABLED:     estimated_value: 4500
// DISABLED:   }
// DISABLED: ];
// DISABLED: 
// DISABLED: async function addVintageComics() {
// DISABLED:   console.log('Adding vintage collectible comics to Supabase...\n');
// DISABLED:   
// DISABLED:   for (const comic of vintageComics) {
// DISABLED:       .from('comic_issues')
// DISABLED:       .upsert({
// DISABLED:         ...comic,
// DISABLED:         created_at: new Date().toISOString(),
// DISABLED:         updated_at: new Date().toISOString()
// DISABLED:       }, {
// DISABLED:         onConflict: 'series,issue_number',
// DISABLED:         ignoreDuplicates: false
// DISABLED:       });
// DISABLED:     
// DISABLED:     if (error) {
// DISABLED:       console.error('Error adding ' + comic.title + ':', error.message);
// DISABLED:     } else {
// DISABLED:       console.log('Added: ' + comic.title + ' (' + comic.era + ' Age, Est. $' + comic.estimated_value + ')');
// DISABLED:     }
// DISABLED:   }
// DISABLED:   
// DISABLED:   console.log('\nVintage comics added successfully!');
// DISABLED: }
// DISABLED: 
// DISABLED: addVintageComics();
